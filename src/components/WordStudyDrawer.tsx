import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, Languages, Sparkles, X } from 'lucide-react';
import type {
  OriginalChapterData,
  OriginalLang,
  SelectedWordContext,
  StrongsDictionary,
} from '../types/bible';
import { decodeMorphology } from '../lib/morphology';
import { formatHebrewWord, loadLexicon } from '../lib/originalApi';
import { getPtGloss } from '../lib/ptGlosses';

interface WordStudyDrawerProps {
  wordContext: SelectedWordContext | null;
  directStrongCode: string | null; // e.g., opened directly from Strong's search ("H430" or "G3056")
  originalChapter: OriginalChapterData | null;
  showHebrewCantillation: boolean;
  onJumpToVerse?: (verse: number) => void;
  onClose: () => void;
}

interface LexiconTrailItem {
  code: string;
  lang: OriginalLang;
}

export function WordStudyDrawer({
  wordContext,
  directStrongCode,
  originalChapter,
  showHebrewCantillation,
  onJumpToVerse,
  onClose,
}: WordStudyDrawerProps) {
  const initialCode = directStrongCode || wordContext?.strong || '';
  const initialLang: OriginalLang = directStrongCode
    ? directStrongCode.startsWith('H')
      ? 'he'
      : 'el'
    : wordContext?.lang || 'he';

  const [trail, setTrail] = useState<LexiconTrailItem[]>(() =>
    initialCode ? [{ code: initialCode, lang: initialLang }] : []
  );
  const [dict, setDict] = useState<StrongsDictionary | null>(null);
  const [loadingDict, setLoadingDict] = useState(false);

  // Reset trail when a new word or direct Strong code is clicked
  useEffect(() => {
    const code = directStrongCode || wordContext?.strong || '';
    const lang: OriginalLang = directStrongCode
      ? directStrongCode.startsWith('H')
        ? 'he'
        : 'el'
      : wordContext?.lang || 'he';
    setTrail(code ? [{ code, lang }] : []);
  }, [wordContext, directStrongCode]);

  const currentItem = trail[trail.length - 1] || null;
  const activeCode = currentItem?.code || '';
  const activeLang: OriginalLang = currentItem?.lang || initialLang;
  const isAtRootWord = !directStrongCode && trail.length <= 1;

  useEffect(() => {
    if (!activeCode) return;
    let active = true;
    setLoadingDict(true);
    loadLexicon(activeLang)
      .then(d => {
        if (active) {
          setDict(d);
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

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const entry = activeCode && dict ? dict[activeCode] : null;
  const ptGloss = getPtGloss(activeCode);

  const decodedMorph = useMemo(() => {
    if (!isAtRootWord || !wordContext?.morph) return null;
    return decodeMorphology(wordContext.lang, wordContext.morph);
  }, [isAtRootWord, wordContext]);

  // Count & list verses in current chapter sharing this Strong's number
  const chapterOccurrences = useMemo(() => {
    if (!activeCode || !originalChapter) return [];
    const verses: number[] = [];
    for (const [vStr, tokens] of Object.entries(originalChapter.v)) {
      if (tokens.some(t => t[1] === activeCode)) {
        verses.push(parseInt(vStr, 10));
      }
    }
    return verses.sort((a, b) => a - b);
  }, [activeCode, originalChapter]);

  const openCrossRef = (refCode: string) => {
    const lang: OriginalLang = refCode.startsWith('H') ? 'he' : 'el';
    setTrail(prev => [...prev, { code: refCode, lang }]);
  };

  // Render Strong's derivation/definition text with clickable H#### / G#### cross-references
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

  const displayScript = isAtRootWord && wordContext
    ? wordContext.lang === 'he'
      ? formatHebrewWord(wordContext.surface, showHebrewCantillation)
      : wordContext.surface
    : entry?.l || '';

  return (
    <div className="drawer-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <aside className="study-drawer" role="dialog" aria-label="Estudo de Palavra e Léxico Strong">
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {trail.length > 1 && (
              <button
                className="icon-btn"
                style={{ width: 30, height: 30, minWidth: 30, padding: 0 }}
                onClick={() => setTrail(prev => prev.slice(0, -1))}
                title="Voltar ao termo anterior"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--accent)' }}>
                {activeLang === 'he' ? 'Hebraico / Aramaico' : 'Grego Koiné'} • Strong
              </div>
              <h2 style={{ margin: 0, fontSize: 18 }}>
                {isAtRootWord && wordContext
                  ? `${wordContext.bookName} ${wordContext.chapter}:${wordContext.verse}`
                  : activeCode || 'Estudo de Palavra'}
              </h2>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          {/* Hero Original Word Card */}
          <div className="word-hero-card">
            <div
              className={`word-hero-script ${activeLang === 'he' ? 'script-he' : 'script-el'}`}
              dir={activeLang === 'he' ? 'rtl' : 'ltr'}
            >
              {displayScript}
            </div>

            <div className="word-hero-meta">
              {activeCode && <span className="strong-pill">{activeCode}</span>}
              {entry?.x && <span className="translit-pill">{entry.x}</span>}
              {entry?.p && <span className="pron-pill">/{entry.p}/</span>}
            </div>

            {entry?.l && isAtRootWord && entry.l !== displayScript && (
              <div className="word-lemma-row">
                <span>Forma léxica (lema):</span>
                <strong
                  className={activeLang === 'he' ? 'script-he' : 'script-el'}
                  dir={activeLang === 'he' ? 'rtl' : 'ltr'}
                  style={{ fontSize: activeLang === 'he' ? 20 : 16 }}
                >
                  {entry.l}
                </strong>
              </div>
            )}

            {ptGloss && (
              <div className="pt-gloss-banner">
                <Sparkles size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <span className="pt-gloss-label">Português (PT-BR): </span>
                  <strong>{ptGloss}</strong>
                </div>
              </div>
            )}
          </div>

          {/* Morphology Section (PT-BR) */}
          {decodedMorph && (
            <section className="word-section">
              <div className="word-section-title">
                <Languages size={14} />
                <span>Análise Morfológica (PT-BR)</span>
                <code className="morph-code-tag">{decodedMorph.raw}</code>
              </div>

              <div className="morph-parts-list">
                {decodedMorph.parts.map((part, idx) => (
                  <div key={idx} className="morph-part-card">
                    <div className="morph-part-role">{part.role}</div>
                    {part.details.length > 0 && (
                      <div className="morph-chip-row">
                        {part.details.map((d, j) => (
                          <span key={j} className="morph-chip">
                            {d}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Strong's Lexicon Full Details */}
          <section className="word-section">
            <div className="word-section-title">
              <BookOpen size={14} />
              <span>Dicionário Strong {activeCode ? `(${activeCode})` : ''}</span>
            </div>

            {loadingDict ? (
              <div className="empty-state" style={{ padding: '16px 8px' }}>
                Carregando léxico Strong...
              </div>
            ) : !entry ? (
              <div className="empty-state" style={{ padding: '16px 8px' }}>
                Nenhum verbete Strong vinculado diretamente a este termo.
                {wordContext?.rawLemma && (
                  <div style={{ marginTop: 6 }}>
                    Lema original: <strong>{wordContext.rawLemma}</strong>
                  </div>
                )}
              </div>
            ) : (
              <div className="lexicon-details-card">
                {entry.s && (
                  <div className="lexicon-field">
                    <div className="lexicon-field-label">Definição de Strong (EN)</div>
                    <p>{renderWithCrossRefs(entry.s)}</p>
                  </div>
                )}

                {entry.k && (
                  <div className="lexicon-field">
                    <div className="lexicon-field-label">Traduções tradicionais (KJV)</div>
                    <p>{renderWithCrossRefs(entry.k)}</p>
                  </div>
                )}

                {entry.d && (
                  <div className="lexicon-field">
                    <div className="lexicon-field-label">Etimologia / Raiz (clique nos códigos)</div>
                    <p>{renderWithCrossRefs(entry.d)}</p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Occurrences in current chapter */}
          {chapterOccurrences.length > 0 && (
            <section className="word-section">
              <div className="word-section-title">
                <span>
                  Ocorrências neste capítulo ({chapterOccurrences.length} versículo
                  {chapterOccurrences.length === 1 ? '' : 's'})
                </span>
              </div>
              <div className="pill-group">
                {chapterOccurrences.map(vNum => (
                  <button
                    key={vNum}
                    className="filter-pill"
                    onClick={() => {
                      onJumpToVerse?.(vNum);
                      onClose();
                    }}
                  >
                    v. {vNum}
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="lexicon-attribution">
            Fontes: Open Scriptures Hebrew Bible (WLC / CC BY 4.0) • MorphGNT SBLGNT (CC BY-SA 3.0) • Open Scriptures Strong&apos;s Dictionary.
          </div>
        </div>
      </aside>
    </div>
  );
}
