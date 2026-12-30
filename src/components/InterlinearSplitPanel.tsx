import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type {
  BookMeta,
  OriginalChapterData,
  OriginalLang,
  OriginalWordToken,
  SearchIndexEntry,
  SelectedWordContext,
  StrongsDictionary,
  TranslationId,
} from '../types/bible';
import { loadSearchIndex } from '../lib/bibleApi';
import { describeConstructionPt } from '../lib/morphology';
import {
  formatHebrewWord,
  loadConcordance,
  loadLexicon,
  loadStrongsCounts,
} from '../lib/originalApi';
import { getPtGloss } from '../lib/ptGlosses';

interface InterlinearSplitPanelProps {
  books: BookMeta[];
  translation: TranslationId;
  wordContext: SelectedWordContext | null;
  directStrongCode: string | null;
  originalChapter: OriginalChapterData | null;
  showHebrewCantillation: boolean;
  onSelectWordInVerse: (nextWord: SelectedWordContext) => void;
  onNavigateVerse: (bookId: string, chapter: number, verse: number) => void;
  onClose: () => void;
}

interface TrailItem {
  code: string;
  lang: OriginalLang;
}

type PanelTab = 'definition' | 'occurrences';

export function InterlinearSplitPanel({
  books,
  translation,
  wordContext,
  directStrongCode,
  originalChapter,
  showHebrewCantillation,
  onSelectWordInVerse,
  onNavigateVerse,
  onClose,
}: InterlinearSplitPanelProps) {
  const [tab, setTab] = useState<PanelTab>('definition');
  const [occScope, setOccScope] = useState<'all' | 'book'>('all');
  const [occLimit, setOccLimit] = useState(40);

  const initialCode = directStrongCode || wordContext?.strong || '';
  const initialLang: OriginalLang = directStrongCode
    ? directStrongCode.startsWith('H')
      ? 'he'
      : 'el'
    : wordContext?.lang || 'he';

  const [trail, setTrail] = useState<TrailItem[]>(() =>
    initialCode ? [{ code: initialCode, lang: initialLang }] : []
  );
  const [dict, setDict] = useState<StrongsDictionary | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [concordance, setConcordance] = useState<Record<string, number[]> | null>(null);
  const [searchIndex, setSearchIndex] = useState<SearchIndexEntry[] | null>(null);
  const [loadingDict, setLoadingDict] = useState(false);
  const [loadingOcc, setLoadingOcc] = useState(false);

  // Reset when target word changes
  useEffect(() => {
    const code = directStrongCode || wordContext?.strong || '';
    const lang: OriginalLang = directStrongCode
      ? directStrongCode.startsWith('H')
        ? 'he'
        : 'el'
      : wordContext?.lang || 'he';
    setTrail(code ? [{ code, lang }] : []);
    setTab('definition');
    setOccLimit(40);
  }, [wordContext?.strong, wordContext?.verse, wordContext?.tokenIndex, directStrongCode]);

  const currentItem = trail[trail.length - 1] || null;
  const activeCode = currentItem?.code || '';
  const activeLang: OriginalLang = currentItem?.lang || initialLang;
  const isAtRootWord = !directStrongCode && !!wordContext && trail.length <= 1;

  // Load Strong's dictionary + occurrence counts
  useEffect(() => {
    if (!activeCode) return;
    let active = true;
    setLoadingDict(true);
    Promise.all([loadLexicon(activeLang), loadStrongsCounts()])
      .then(([d, c]) => {
        if (active) {
          setDict(d);
          setCounts(c);
          setLoadingDict(false);
        }
      })
      .catch(() => {
        if (active) setLoadingDict(false);
      });
    return () => {
      active = false;
    };
  }, [activeLang, activeCode]);

  // Lazy-load concordance + verse texts when Occurrences tab is opened
  useEffect(() => {
    if (tab !== 'occurrences' || !activeCode) return;
    let active = true;
    setLoadingOcc(true);
    Promise.all([loadConcordance(activeLang), loadSearchIndex(translation)])
      .then(([conc, idx]) => {
        if (active) {
          setConcordance(conc);
          setSearchIndex(idx);
          setLoadingOcc(false);
        }
      })
      .catch(() => {
        if (active) setLoadingOcc(false);
      });
    return () => {
      active = false;
    };
  }, [tab, activeLang, activeCode, translation]);

  // Verse tokens for prev/next word stepping
  const verseTokens: OriginalWordToken[] = useMemo(() => {
    if (!wordContext || !originalChapter) return [];
    if (wordContext.verse === 0) return originalChapter.title || [];
    return originalChapter.v[String(wordContext.verse)] || [];
  }, [wordContext, originalChapter]);

  const currentTokenIdx = useMemo(() => {
    if (!wordContext || verseTokens.length === 0) return -1;
    if (typeof wordContext.tokenIndex === 'number' && wordContext.tokenIndex >= 0 && wordContext.tokenIndex < verseTokens.length) {
      return wordContext.tokenIndex;
    }
    return verseTokens.findIndex(
      t => t[0] === wordContext.surface && t[1] === wordContext.strong
    );
  }, [wordContext, verseTokens]);

  const selectTokenByIndex = (idx: number) => {
    if (!wordContext || idx < 0 || idx >= verseTokens.length) return;
    const tok = verseTokens[idx];
    onSelectWordInVerse({
      ...wordContext,
      surface: tok[0],
      strong: tok[1],
      morph: tok[2],
      rawLemma: tok[3],
      tokenIndex: idx,
      ptPhrase: getPtGloss(tok[1])?.split(',')[0] || tok[0],
      phraseId: undefined,
    });
  };

  // Fast verse text lookup map for occurrences
  const verseTextLookup = useMemo(() => {
    if (!searchIndex) return null;
    const map = new Map<string, string>();
    for (const [bIdx, ch, v, txt] of searchIndex) {
      map.set(`${bIdx}:${ch}:${v}`, txt);
    }
    return map;
  }, [searchIndex]);

  const currentBookIdx = wordContext
    ? books.findIndex(b => b.id === wordContext.bookId)
    : -1;

  const occurrenceList = useMemo(() => {
    if (!activeCode || !concordance) return [];
    const flat = concordance[activeCode] || [];
    const list: { book: BookMeta; bookIdx: number; chapter: number; verse: number; text: string }[] = [];
    for (let i = 0; i < flat.length; i += 3) {
      const bIdx = flat[i];
      const ch = flat[i + 1];
      const v = flat[i + 2];
      if (occScope === 'book' && currentBookIdx >= 0 && bIdx !== currentBookIdx) continue;
      const book = books[bIdx];
      if (!book) continue;
      const text = verseTextLookup?.get(`${bIdx}:${ch}:${v}`) || '';
      list.push({ book, bookIdx: bIdx, chapter: ch, verse: v, text });
    }
    return list;
  }, [activeCode, concordance, occScope, currentBookIdx, books, verseTextLookup]);

  const entry = activeCode && dict ? dict[activeCode] : null;
  const ptGloss = getPtGloss(activeCode);
  const totalOccurrences = activeCode && counts ? counts[activeCode] || 0 : 0;

  const construction = useMemo(() => {
    if (!isAtRootWord || !wordContext) return null;
    return describeConstructionPt(wordContext.lang, wordContext.morph, wordContext.rawLemma);
  }, [isAtRootWord, wordContext]);

  const displayScript =
    isAtRootWord && wordContext
      ? wordContext.lang === 'he'
        ? formatHebrewWord(wordContext.surface, showHebrewCantillation)
        : wordContext.surface
      : entry?.l || '';

  const openCrossRef = (refCode: string) => {
    const lang: OriginalLang = refCode.startsWith('H') ? 'he' : 'el';
    setTrail(prev => [...prev, { code: refCode, lang }]);
    setTab('definition');
  };

  const renderWithCrossRefs = (text: string) => {
    const parts = text.split(/(\b[HG]\d{1,4}\b)/g);
    return parts.map((part, idx) => {
      if (/^[HG]\d{1,4}$/.test(part)) {
        return (
          <button
            key={idx}
            type="button"
            className="strong-inline-link"
            onClick={() => openCrossRef(part)}
            title={`Abrir verbete Strong ${part}`}
          >
            {part}
          </button>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const ptHeadline = ptGloss
    ? ptGloss.replace(/,\s*/g, ' · ')
    : isAtRootWord && wordContext?.ptPhrase
      ? wordContext.ptPhrase
      : entry?.k
        ? entry.k.split(',').slice(0, 3).join(' · ')
        : activeCode;

  return (
    <aside className="split-inspector" aria-label="Detalhes da palavra no texto original">
      {/* Top navigation bar inside right split pane (like reference video) */}
      <div className="split-inspector-topbar">
        <div className="split-nav-controls">
          {trail.length > 1 ? (
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '4px 10px', fontSize: 12.5, display: 'inline-flex', alignItems: 'center', gap: 5 }}
              onClick={() => setTrail(prev => prev.slice(0, -1))}
            >
              <ArrowLeft size={14} />
              Voltar
            </button>
          ) : verseTokens.length > 0 && wordContext ? (
            <>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30, minWidth: 30, padding: 0 }}
                disabled={currentTokenIdx <= 0}
                onClick={() => selectTokenByIndex(currentTokenIdx - 1)}
                title="Palavra anterior no versículo"
                aria-label="Palavra anterior"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 30, height: 30, minWidth: 30, padding: 0 }}
                disabled={currentTokenIdx < 0 || currentTokenIdx >= verseTokens.length - 1}
                onClick={() => selectTokenByIndex(currentTokenIdx + 1)}
                title="Próxima palavra no versículo"
                aria-label="Próxima palavra"
              >
                <ChevronRight size={16} />
              </button>

              <select
                className="split-word-select"
                value={currentTokenIdx >= 0 ? currentTokenIdx : 0}
                onChange={e => selectTokenByIndex(Number(e.target.value))}
                aria-label="Selecionar palavra do versículo"
              >
                {verseTokens.map((tok, idx) => {
                  const pt = getPtGloss(tok[1])?.split(',')[0];
                  const script =
                    wordContext.lang === 'he'
                      ? formatHebrewWord(tok[0], false)
                      : tok[0];
                  const label =
                    idx === currentTokenIdx && wordContext.ptPhrase
                      ? `${wordContext.ptPhrase} (${script})`
                      : pt
                        ? `${pt} (${script})`
                        : `${script}${tok[1] ? ` • ${tok[1]}` : ''}`;
                  return (
                    <option key={idx} value={idx}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </>
          ) : (
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Dicionário Strong • {activeCode}
            </span>
          )}
        </div>

        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          title="Fechar painel lateral"
          aria-label="Fechar painel de detalhes"
        >
          <X size={17} />
        </button>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="split-inspector-body">
        {/* Hero Word Block */}
        <div className="split-hero">
          <div
            className={`split-hero-script ${activeLang === 'he' ? 'script-he' : 'script-el'}`}
            dir={activeLang === 'he' ? 'rtl' : 'ltr'}
          >
            {displayScript}
          </div>
          <div className="split-hero-subtitle">
            {entry?.x && <span className="split-translit">{entry.x}</span>}
            {isAtRootWord && wordContext?.ptPhrase && (
              <>
                <span className="split-dot">·</span>
                <strong className="split-pt-phrase">{wordContext.ptPhrase}</strong>
              </>
            )}
            {activeCode && (
              <>
                <span className="split-dot">·</span>
                <span className="split-strong-code">{activeCode}</span>
              </>
            )}
          </div>
        </div>

        {/* Underline Tabs: Definição | Ocorrências [N] */}
        <div className="split-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'definition'}
            className={`split-tab ${tab === 'definition' ? 'active' : ''}`}
            onClick={() => setTab('definition')}
          >
            Definição
          </button>
          <button
            role="tab"
            aria-selected={tab === 'occurrences'}
            className={`split-tab ${tab === 'occurrences' ? 'active' : ''}`}
            onClick={() => setTab('occurrences')}
          >
            <span>Ocorrências</span>
            {totalOccurrences > 0 && (
              <span className="split-tab-count">{totalOccurrences}</span>
            )}
          </button>
        </div>

        {tab === 'definition' ? (
          <div className="split-def-content">
            {loadingDict ? (
              <div className="empty-state">Carregando léxico Strong...</div>
            ) : (
              <>
                {/* 1. SENTIDO NESTE VERSÍCULO */}
                <section className="split-section">
                  <div className="il-eyebrow">SENTIDO NESTE VERSÍCULO</div>
                  <div className="split-meaning-headline">{ptHeadline}</div>
                  {entry?.s && (
                    <p className="split-paragraph">{renderWithCrossRefs(entry.s)}</p>
                  )}
                  {entry?.k && (
                    <p className="split-paragraph muted">
                      <strong>Traduções tradicionais:</strong> {renderWithCrossRefs(entry.k)}
                    </p>
                  )}
                </section>

                {/* 2. COMO ESTA FORMA É CONSTRUÍDA */}
                {construction && (
                  <section className="split-section">
                    <div className="il-eyebrow" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>COMO ESTA FORMA É CONSTRUÍDA</span>
                      {wordContext?.morph && (
                        <code className="morph-code-tag">{wordContext.morph}</code>
                      )}
                    </div>
                    <p className="split-paragraph">{construction.sentence}</p>
                  </section>
                )}

                {/* 3. FORMA DE DICIONÁRIO */}
                {entry && (
                  <section className="split-section">
                    <div className="il-eyebrow">FORMA DE DICIONÁRIO</div>
                    <div className="split-dict-lemma-row">
                      <span
                        className={`split-dict-lemma ${activeLang === 'he' ? 'script-he' : 'script-el'}`}
                        dir={activeLang === 'he' ? 'rtl' : 'ltr'}
                      >
                        {entry.l}
                      </span>
                      {construction?.dictionaryPos && (
                        <span className="split-dict-pos">{construction.dictionaryPos}</span>
                      )}
                      {entry.p && <span className="split-dict-pos">/{entry.p}/</span>}
                    </div>
                    {entry.d && (
                      <p className="split-paragraph muted" style={{ marginTop: 10 }}>
                        <strong>Etimologia:</strong> {renderWithCrossRefs(entry.d)}
                      </p>
                    )}
                  </section>
                )}

                <div className="lexicon-attribution">
                  Fonte lexical: Open Scriptures Strong&apos;s Dictionary •{' '}
                  {activeLang === 'he'
                    ? 'Open Scriptures Hebrew Bible (WLC / CC BY 4.0)'
                    : 'MorphGNT / SBLGNT (CC BY-SA 3.0)'}
                  .
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="split-occ-content">
            {currentBookIdx >= 0 && (
              <div className="pill-group" style={{ marginBottom: 14 }}>
                <button
                  className={`filter-pill ${occScope === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setOccScope('all');
                    setOccLimit(40);
                  }}
                >
                  Toda a Bíblia ({totalOccurrences})
                </button>
                <button
                  className={`filter-pill ${occScope === 'book' ? 'active' : ''}`}
                  onClick={() => {
                    setOccScope('book');
                    setOccLimit(40);
                  }}
                >
                  {wordContext?.bookName}
                </button>
              </div>
            )}

            {loadingOcc ? (
              <div className="empty-state">Carregando ocorrências em toda a Bíblia...</div>
            ) : occurrenceList.length === 0 ? (
              <div className="empty-state">
                Nenhuma ocorrência encontrada neste escopo.
              </div>
            ) : (
              <>
                <div className="split-occ-list">
                  {occurrenceList.slice(0, occLimit).map(item => (
                    <button
                      key={`${item.book.id}-${item.chapter}-${item.verse}`}
                      type="button"
                      className="split-occ-item"
                      onClick={() => onNavigateVerse(item.book.id, item.chapter, item.verse)}
                    >
                      <span className="search-result-ref">
                        {item.book.name} {item.chapter}:{item.verse}
                      </span>
                      <span className="search-result-text">{item.text}</span>
                    </button>
                  ))}
                </div>

                {occurrenceList.length > occLimit && (
                  <div style={{ textAlign: 'center', paddingTop: 12 }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => setOccLimit(l => l + 50)}
                    >
                      Mostrar mais ({occurrenceList.length - occLimit} restantes)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
