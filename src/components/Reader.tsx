import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Languages,
  StickyNote,
  X,
} from 'lucide-react';
import type {
  BookData,
  BookMeta,
  ChapterData,
  FootnoteData,
  HighlightColor,
  OriginalBookData,
  OriginalChapterData,
  OriginalWordToken,
  ReadingSettings,
  SelectedWordContext,
  StrongsDictionary,
  UserStudyData,
  VerseData,
} from '../types/bible';
import { TRANSLATIONS, getVersePlainText } from '../lib/bibleApi';
import { alignVerseInterlinear } from '../lib/interlinearAligner';
import { formatHebrewWord } from '../lib/originalApi';
import { getPtGloss } from '../lib/ptGlosses';
import { makeChapterKey, makeVerseKey } from '../lib/storage';
import { VerseOfDayBanner } from './VerseOfDayBanner';

interface NavTarget {
  bookId: string;
  bookName: string;
  chapter: number;
}

interface ReaderProps {
  books: BookMeta[];
  bookData: BookData | null;
  chapterData: ChapterData | null;
  originalBook: OriginalBookData | null;
  originalChapter: OriginalChapterData | null;
  activeLexicon: StrongsDictionary | null;
  loadingOriginal: boolean;
  activeStrongCode: string | null;
  activePhraseId: string | null;
  loading: boolean;
  settings: ReadingSettings;
  study: UserStudyData;
  targetVerse: number | null;
  prevTarget: NavTarget | null;
  nextTarget: NavTarget | null;
  onNavigate: (bookId: string, chapter: number, verse?: number) => void;
  onToggleReadChapter: (bookId: string, chapter: number) => void;
  onHighlightVerses: (verses: VerseData[], color: HighlightColor | null) => void;
  onToggleBookmarkVerses: (verses: VerseData[]) => void;
  onOpenNoteEditor: (verse: VerseData) => void;
  onCopyVerses: (verses: VerseData[]) => void;
  onSelectOriginalWord: (ctx: SelectedWordContext) => void;
  onClickInterlinearPhrase: (ctx: SelectedWordContext, rect: DOMRect) => void;
  onDismissVod: () => void;
  onClearTargetVerse: () => void;
}

const HIGHLIGHT_OPTIONS: { color: HighlightColor; label: string }[] = [
  { color: 'amber', label: 'Âmbar' },
  { color: 'sage', label: 'Verde sálvia' },
  { color: 'sky', label: 'Azul celeste' },
  { color: 'rose', label: 'Rosa' },
  { color: 'lavender', label: 'Lavanda' },
];

export function Reader({
  books,
  bookData,
  chapterData,
  originalBook,
  originalChapter,
  activeLexicon,
  loadingOriginal,
  activeStrongCode,
  activePhraseId,
  loading,
  settings,
  study,
  targetVerse,
  prevTarget,
  nextTarget,
  onNavigate,
  onToggleReadChapter,
  onHighlightVerses,
  onToggleBookmarkVerses,
  onOpenNoteEditor,
  onCopyVerses,
  onSelectOriginalWord,
  onClickInterlinearPhrase,
  onDismissVod,
  onClearTargetVerse,
}: ReaderProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [activeFootnote, setActiveFootnote] = useState<FootnoteData | null>(null);
  const [flashedVerse, setFlashedVerse] = useState<number | null>(null);

  useEffect(() => {
    setSelectedVerses([]);
    setActiveFootnote(null);
    if (!targetVerse && scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [bookData?.id, chapterData?.n]);

  useEffect(() => {
    if (!targetVerse || !chapterData) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`verse-${targetVerse}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setFlashedVerse(targetVerse);
      }
      onClearTargetVerse();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [targetVerse, chapterData, onClearTargetVerse]);

  useEffect(() => {
    if (!flashedVerse) return;
    const t = window.setTimeout(() => setFlashedVerse(null), 2600);
    return () => window.clearTimeout(t);
  }, [flashedVerse]);

  const footnoteMap = useMemo(() => {
    const map = new Map<string, FootnoteData>();
    if (chapterData?.fn) {
      for (const f of chapterData.fn) {
        map.set(f.label, f);
      }
    }
    return map;
  }, [chapterData]);

  const toggleVerseSelection = (vNum: number) => {
    setSelectedVerses(prev =>
      prev.includes(vNum) ? prev.filter(n => n !== vNum) : [...prev, vNum].sort((a, b) => a - b)
    );
  };

  const selectedVerseObjects = useMemo(() => {
    if (!chapterData) return [];
    const set = new Set(selectedVerses);
    return chapterData.v.filter(v => set.has(v.n));
  }, [chapterData, selectedVerses]);

  const selectionLabel = useMemo(() => {
    if (!bookData || !chapterData || selectedVerses.length === 0) return '';
    if (selectedVerses.length === 1) {
      return `${bookData.abbr} ${chapterData.n}:${selectedVerses[0]}`;
    }
    const isContiguous = selectedVerses.every(
      (n, idx) => idx === 0 || n === selectedVerses[idx - 1] + 1
    );
    if (isContiguous) {
      return `${bookData.abbr} ${chapterData.n}:${selectedVerses[0]}-${
        selectedVerses[selectedVerses.length - 1]
      }`;
    }
    return `${bookData.abbr} ${chapterData.n} (${selectedVerses.length} vers.)`;
  }, [bookData, chapterData, selectedVerses]);

  const isAllSelectedBookmarked = useMemo(() => {
    if (!bookData || !chapterData || selectedVerses.length === 0) return false;
    return selectedVerses.every(
      vNum => !!study.bookmarks[makeVerseKey(bookData.id, chapterData.n, vNum)]
    );
  }, [bookData, chapterData, selectedVerses, study.bookmarks]);

  const activeSelectionColor = useMemo(() => {
    if (!bookData || !chapterData || selectedVerses.length === 0) return null;
    const firstKey = makeVerseKey(bookData.id, chapterData.n, selectedVerses[0]);
    const color = study.highlights[firstKey]?.color || null;
    if (!color) return null;
    const sameForAll = selectedVerses.every(
      vNum => study.highlights[makeVerseKey(bookData.id, chapterData.n, vNum)]?.color === color
    );
    return sameForAll ? color : null;
  }, [bookData, chapterData, selectedVerses, study.highlights]);

  const origLang = originalBook?.lang || (bookData?.testament === 'NT' ? 'el' : 'he');
  const isRtl = origLang === 'he';
  const isInterlinearInline = settings.readingMode === 'interlinear';
  const needsAlignment =
    settings.readingMode === 'interlinear' || settings.readingMode === 'parallel';

  // Precompute aligned Portuguese phrases for all verses in current chapter when Interlinear or Parallel is ON
  const alignedChapterPhrases = useMemo(() => {
    if (!needsAlignment || !chapterData || !originalChapter) return null;
    const map = new Map<number, ReturnType<typeof alignVerseInterlinear>>();
    for (const verse of chapterData.v) {
      const toks = originalChapter.v[String(verse.n)] || [];
      map.set(verse.n, alignVerseInterlinear(verse, toks, origLang, activeLexicon));
    }
    return map;
  }, [needsAlignment, chapterData, originalChapter, origLang, activeLexicon]);

  const renderVerseContent = (verse: VerseData) => {
    if (typeof verse.t === 'string') {
      return verse.t;
    }
    return verse.t.map((seg, idx) => {
      if (seg.fn) {
        if (!settings.showFootnotes) return null;
        const fnObj = footnoteMap.get(seg.fn);
        const isActive = activeFootnote?.label === seg.fn;
        return (
          <button
            key={`fn-${idx}`}
            type="button"
            className={`fn-marker ${isActive ? 'active' : ''}`}
            title={fnObj ? `${fnObj.ref} — ${fnObj.text}` : `Nota ${seg.fn}`}
            onClick={e => {
              e.stopPropagation();
              if (!fnObj) return;
              setActiveFootnote(prev => (prev?.label === fnObj.label ? null : fnObj));
            }}
          >
            {seg.fn}
          </button>
        );
      }
      if (seg.i) {
        return (
          <em key={`seg-${idx}`} className="supplied-word">
            {seg.t}
          </em>
        );
      }
      return <span key={`seg-${idx}`}>{seg.t}</span>;
    });
  };

  const renderInterlinearVerseContent = (verse: VerseData) => {
    const phrases = alignedChapterPhrases?.get(verse.n);
    if (!phrases || !bookData || !chapterData) {
      return renderVerseContent(verse);
    }

    return phrases.map(phrase => {
      if (!phrase.token) {
        return <span key={phrase.id}>{phrase.text}</span>;
      }
      const tok = phrase.token;
      const isActive = activePhraseId === phrase.id;
      return (
        <span key={phrase.id}>
          {phrase.leadingSpace}
          <button
            type="button"
            className={`interlinear-phrase-btn ${isActive ? 'active' : ''}`}
            onClick={e => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              onClickInterlinearPhrase(
                {
                  lang: origLang,
                  surface: tok[0],
                  strong: tok[1],
                  morph: tok[2],
                  rawLemma: tok[3],
                  bookId: bookData.id,
                  bookName: bookData.name,
                  chapter: chapterData.n,
                  verse: verse.n,
                  ptPhrase: phrase.displayText,
                  tokenIndex: phrase.tokenIndex,
                  phraseId: phrase.id,
                },
                rect
              );
            }}
          >
            {phrase.displayText}
          </button>
          {phrase.trailingPunct}
        </span>
      );
    });
  };

  const handleWordClick = (
    token: OriginalWordToken,
    verseNum: number,
    tokenIndex: number,
    ptPhraseOverride?: string
  ) => {
    if (!bookData || !chapterData || !originalBook) return;
    onSelectOriginalWord({
      lang: originalBook.lang,
      surface: token[0],
      strong: token[1],
      morph: token[2],
      rawLemma: token[3],
      bookId: bookData.id,
      bookName: bookData.name,
      chapter: chapterData.n,
      verse: verseNum,
      ptPhrase: ptPhraseOverride || getPtGloss(token[1])?.split(',')[0],
      tokenIndex,
    });
  };

  const chapterIsRead =
    bookData && chapterData ? !!study.readChapters[makeChapterKey(bookData.id, chapterData.n)] : false;

  return (
    <main className="reader-scroll" ref={scrollRef}>
      <div className={`reader-container ${settings.readingMode === 'parallel' ? 'wide-parallel' : ''}`}>
        {settings.showVerseOfDay && (
          <VerseOfDayBanner
            books={books}
            translation={settings.translation}
            onNavigate={(bId, ch, v) => onNavigate(bId, ch, v)}
            onDismiss={onDismissVod}
          />
        )}

        {loading || !bookData || !chapterData ? (
          <div className="empty-state" style={{ paddingTop: 80 }}>
            Carregando capítulo...
          </div>
        ) : (
          <>
            <header className="chapter-header">
              <div className="chapter-eyebrow">
                {bookData.testament === 'AT' ? 'Antigo Testamento' : 'Novo Testamento'} •{' '}
                {bookData.category} • {TRANSLATIONS[settings.translation].abbr}
              </div>
              <h1 className="chapter-book-title">
                {chapterData.n === 1 ? bookData.fullTitle : bookData.name}
              </h1>
              <div className="chapter-num-display">
                {bookData.id === 'psa' ? `Salmo ${chapterData.n}` : chapterData.n}
              </div>

              {chapterData.title && <p className="hebrew-title">{chapterData.title}</p>}

              {(settings.readingMode === 'parallel' || settings.readingMode === 'original_cards') &&
                originalChapter?.title &&
                originalChapter.title.length > 0 && (
                  <div
                    className="parallel-orig-col dir-rtl"
                    style={{ justifyContent: 'center', marginTop: 10 }}
                  >
                    {originalChapter.title.map((tok, i) => (
                      <button
                        key={`title-w-${i}`}
                        type="button"
                        className={`orig-word-btn script-he ${
                          activeStrongCode && tok[1] === activeStrongCode ? 'active-strong' : ''
                        }`}
                        onClick={() => handleWordClick(tok, 0, i)}
                        title={tok[1] ? `${tok[1]} • Clique para análise` : 'Clique para análise'}
                      >
                        {formatHebrewWord(tok[0], settings.showHebrewCantillation)}
                      </button>
                    ))}
                  </div>
                )}

              <div className="chapter-header-actions">
                <button
                  className={`read-toggle-btn ${chapterIsRead ? 'is-read' : ''}`}
                  onClick={() => onToggleReadChapter(bookData.id, chapterData.n)}
                >
                  {chapterIsRead ? <CheckCircle2 size={14} /> : <Check size={14} />}
                  {chapterIsRead ? 'Capítulo lido' : 'Marcar como lido'}
                </button>
              </div>

              {settings.readingMode !== 'pt' && (
                <div>
                  <span className="original-source-banner">
                    <Languages size={13} />
                    {isInterlinearInline
                      ? origLang === 'he'
                        ? 'Modo Interlinear ativo • Clique nas palavras sublinhadas para ver Hebraico (WLC), morfologia e Strong'
                        : 'Modo Interlinear ativo • Clique nas palavras sublinhadas para ver Grego (SBLGNT), morfologia e Strong'
                      : settings.readingMode === 'original_cards'
                        ? origLang === 'he'
                          ? 'Original: Hebraico WLC palavra por palavra (Open Scriptures MorphHB) • Clique em qualquer cartão'
                          : 'Original: Grego Koiné SBLGNT palavra por palavra (MorphGNT) • Clique em qualquer cartão'
                        : origLang === 'he'
                          ? `Paralelo: ${TRANSLATIONS[settings.translation].name} + Hebraico WLC (Open Scriptures MorphHB)`
                          : `Paralelo: ${TRANSLATIONS[settings.translation].name} + Grego Koiné SBLGNT (MorphGNT)`}
                  </span>
                </div>
              )}
            </header>

            <article
              className={`scripture-body font-${settings.font} spacing-${settings.lineSpacing}`}
              style={{ fontSize: `${settings.fontSize}px` }}
            >
              {settings.readingMode === 'parallel' ? (
                <div>
                  {loadingOriginal && !originalChapter && (
                    <div className="empty-state" style={{ padding: '16px 0' }}>
                      Carregando texto original ({origLang === 'he' ? 'Hebraico' : 'Grego'})...
                    </div>
                  )}

                  {chapterData.v.map(verse => {
                    const key = makeVerseKey(bookData.id, chapterData.n, verse.n);
                    const hl = study.highlights[key];
                    const isBookmarked = !!study.bookmarks[key];
                    const note = study.notes[key];
                    const isSelected = selectedVerses.includes(verse.n);
                    const isFlashed = flashedVerse === verse.n;
                    const showInlineFn = activeFootnote && activeFootnote.verse === verse.n;
                    const origTokens = originalChapter?.v[String(verse.n)] || [];

                    return (
                      <div key={verse.n}>
                        {verse.h && <h3 className="section-heading">{verse.h}</h3>}
                        <div
                          id={`verse-${verse.n}`}
                          className={`parallel-verse-row ${hl ? `hl-${hl.color}` : ''} ${
                            isSelected ? 'selected' : ''
                          } ${isFlashed ? 'flash-target' : ''}`}
                        >
                          <div
                            className="parallel-pt-col"
                            onClick={() => toggleVerseSelection(verse.n)}
                          >
                            <sup className="verse-num">{verse.n}</sup>
                            {renderVerseContent(verse)}
                            {(isBookmarked || note) && (
                              <span className="verse-indicators">
                                {isBookmarked && (
                                  <span className="verse-badge-icon" title="Versículo favoritado">
                                    <Bookmark size={11} fill="currentColor" />
                                  </span>
                                )}
                                {note && (
                                  <button
                                    type="button"
                                    className="verse-badge-icon"
                                    title="Ver/editar anotação"
                                    onClick={e => {
                                      e.stopPropagation();
                                      onOpenNoteEditor(verse);
                                    }}
                                  >
                                    <StickyNote size={11} />
                                  </button>
                                )}
                              </span>
                            )}
                          </div>

                          <div className={`parallel-orig-col ${isRtl ? 'dir-rtl' : ''}`}>
                            {origTokens.length === 0 ? (
                              <span
                                style={{
                                  fontFamily: "'Inter', sans-serif",
                                  fontSize: 12.5,
                                  color: 'var(--text-muted)',
                                  fontStyle: 'italic',
                                  direction: 'ltr',
                                }}
                              >
                                {loadingOriginal
                                  ? '...'
                                  : origLang === 'el'
                                    ? '(Omitido nos manuscritos críticos do SBLGNT)'
                                    : '(Versificação combinada ao versículo adjacente no WLC)'}
                              </span>
                            ) : (
                              (() => {
                                const alignedPhrases = alignedChapterPhrases?.get(verse.n) || [];
                                const tokenPtMap = new Map<number, string>();
                                for (const ap of alignedPhrases) {
                                  if (ap.tokenIndex >= 0 && !tokenPtMap.has(ap.tokenIndex)) {
                                    tokenPtMap.set(ap.tokenIndex, ap.displayText);
                                  }
                                }
                                return origTokens.map((tok, wi) => {
                                  const displayWord = isRtl
                                    ? formatHebrewWord(tok[0], settings.showHebrewCantillation)
                                    : tok[0];
                                  const ptGlossRaw = getPtGloss(tok[1]);
                                  const ptUnder =
                                    tok[1] === 'H853'
                                      ? tok[3]?.startsWith('c/')
                                        ? 'e'
                                        : ''
                                      : tokenPtMap.get(wi) ||
                                        (ptGlossRaw ? ptGlossRaw.split(',')[0].replace(/\s*\([^)]*\)/g, '').trim() : '');
                                  const isActiveStrong =
                                    !!activeStrongCode && tok[1] === activeStrongCode;
                                  return (
                                    <button
                                      key={wi}
                                      type="button"
                                      className={`orig-word-btn orig-word-stacked ${
                                        isActiveStrong ? 'active-strong' : ''
                                      }`}
                                      onClick={() => handleWordClick(tok, verse.n, wi, ptUnder || undefined)}
                                      title={
                                        [tok[1], ptGlossRaw || ptUnder, 'Clique para Strong e morfologia']
                                          .filter(Boolean)
                                          .join(' • ')
                                      }
                                    >
                                      <span className={isRtl ? 'orig-word-script script-he' : 'orig-word-script script-el'}>
                                        {displayWord}
                                      </span>
                                      {ptUnder && <span className="orig-word-pt">{ptUnder}</span>}
                                    </button>
                                  );
                                });
                              })()
                            )}
                          </div>
                        </div>

                        {showInlineFn && (
                          <div className="footnote-inline-box" role="note">
                            <div>
                              <strong>
                                [{activeFootnote.label}] {activeFootnote.ref}
                              </strong>
                              {activeFootnote.text}
                            </div>
                            <button
                              className="icon-btn"
                              style={{ width: 24, height: 24, minWidth: 24, padding: 0 }}
                              onClick={() => setActiveFootnote(null)}
                              aria-label="Fechar nota de rodapé"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}

                        {note && (
                          <div className="inline-note-card">
                            <div>
                              <strong style={{ color: 'var(--accent-strong)', marginRight: 6 }}>
                                Nota:
                              </strong>
                              {note.content}
                            </div>
                            <button
                              className="btn-ghost"
                              style={{ padding: '3px 8px', fontSize: 11.5 }}
                              onClick={() => onOpenNoteEditor(verse)}
                            >
                              Editar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : settings.readingMode === 'original_cards' ? (
                <div>
                  {loadingOriginal && !originalChapter && (
                    <div className="empty-state" style={{ padding: '16px 0' }}>
                      Carregando texto original ({origLang === 'he' ? 'Hebraico' : 'Grego'})...
                    </div>
                  )}

                  {chapterData.v.map(verse => {
                    const key = makeVerseKey(bookData.id, chapterData.n, verse.n);
                    const hl = study.highlights[key];
                    const isSelected = selectedVerses.includes(verse.n);
                    const isFlashed = flashedVerse === verse.n;
                    const origTokens = originalChapter?.v[String(verse.n)] || [];

                    return (
                      <div key={verse.n}>
                        {verse.h && <h3 className="section-heading">{verse.h}</h3>}
                        <div
                          id={`verse-${verse.n}`}
                          className={`interlinear-verse-block ${hl ? `hl-${hl.color}` : ''} ${
                            isSelected ? 'selected' : ''
                          } ${isFlashed ? 'flash-target' : ''}`}
                        >
                        <div className="interlinear-verse-header">
                          <button
                            type="button"
                            className="btn-ghost"
                            style={{ padding: '2px 8px', fontSize: 11.5 }}
                            onClick={() => toggleVerseSelection(verse.n)}
                          >
                            {bookData.abbr} {chapterData.n}:{verse.n}
                          </button>
                          <span>{origTokens.length} palavras</span>
                        </div>

                        {origTokens.length === 0 ? (
                          <div
                            style={{
                              fontFamily: "'Inter', sans-serif",
                              fontSize: 13,
                              color: 'var(--text-muted)',
                              fontStyle: 'italic',
                            }}
                          >
                            {origLang === 'el'
                              ? '(Versículo omitido nos manuscritos críticos do SBLGNT)'
                              : '(Versificação combinada ao versículo adjacente no WLC)'}
                          </div>
                        ) : (
                          <div className={`interlinear-words-wrap ${isRtl ? 'dir-rtl' : ''}`}>
                            {origTokens.map((tok, wi) => {
                              const displayWord = isRtl
                                ? formatHebrewWord(tok[0], settings.showHebrewCantillation)
                                : tok[0];
                              const ptQuick = getPtGloss(tok[1]);
                              const isActiveStrong =
                                !!activeStrongCode && tok[1] === activeStrongCode;
                              return (
                                <button
                                  key={wi}
                                  type="button"
                                  className={`interlinear-word-card ${
                                    isActiveStrong ? 'active-strong' : ''
                                  }`}
                                  onClick={() => handleWordClick(tok, verse.n, wi)}
                                >
                                  <span
                                    className={`interlinear-word-surface ${
                                      isRtl ? 'script-he' : 'script-el'
                                    }`}
                                  >
                                    {displayWord}
                                  </span>
                                  {ptQuick && (
                                    <span className="interlinear-word-gloss" title={ptQuick}>
                                      {ptQuick.split(',')[0]}
                                    </span>
                                  )}
                                  {tok[1] && (
                                    <span className="interlinear-word-strong">{tok[1]}</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div
                          className="interlinear-pt-ref"
                          onClick={() => toggleVerseSelection(verse.n)}
                          style={{ cursor: 'pointer' }}
                        >
                          <sup className="verse-num">{verse.n}</sup>
                          {renderVerseContent(verse)}
                        </div>
                      </div>
                      </div>
                    );
                  })}
                </div>
              ) : settings.layout === 'verses' ? (
                <div>
                  {chapterData.v.map(verse => {
                    const key = makeVerseKey(bookData.id, chapterData.n, verse.n);
                    const hl = study.highlights[key];
                    const isBookmarked = !!study.bookmarks[key];
                    const note = study.notes[key];
                    const isSelected = selectedVerses.includes(verse.n);
                    const isFlashed = flashedVerse === verse.n;
                    const showInlineFn = activeFootnote && activeFootnote.verse === verse.n;

                    return (
                      <div key={verse.n}>
                        {verse.h && <h3 className="section-heading">{verse.h}</h3>}
                        <div
                          id={`verse-${verse.n}`}
                          className={`verse-line ${hl ? `hl-${hl.color}` : ''} ${
                            isSelected ? 'selected' : ''
                          } ${isFlashed ? 'flash-target' : ''}`}
                          onClick={() => {
                            if (!isInterlinearInline) toggleVerseSelection(verse.n);
                          }}
                          style={isInterlinearInline ? { cursor: 'default' } : undefined}
                        >
                          {isInterlinearInline ? (
                            <button
                              type="button"
                              className="verse-num-btn"
                              onClick={e => {
                                e.stopPropagation();
                                toggleVerseSelection(verse.n);
                              }}
                              title="Clique no número para destacar, favoritar ou anotar este versículo"
                            >
                              {verse.n}
                            </button>
                          ) : (
                            <sup className="verse-num">{verse.n}</sup>
                          )}

                          {isInterlinearInline
                            ? renderInterlinearVerseContent(verse)
                            : renderVerseContent(verse)}

                          {(isBookmarked || note) && (
                            <span className="verse-indicators">
                              {isBookmarked && (
                                <span
                                  className="verse-badge-icon"
                                  title="Versículo favoritado"
                                >
                                  <Bookmark size={11} fill="currentColor" />
                                </span>
                              )}
                              {note && (
                                <button
                                  type="button"
                                  className="verse-badge-icon"
                                  title="Ver/editar anotação"
                                  onClick={e => {
                                    e.stopPropagation();
                                    onOpenNoteEditor(verse);
                                  }}
                                >
                                  <StickyNote size={11} />
                                </button>
                              )}
                            </span>
                          )}
                        </div>

                        {showInlineFn && (
                          <div className="footnote-inline-box" role="note">
                            <div>
                              <strong>
                                [{activeFootnote.label}] {activeFootnote.ref}
                              </strong>
                              {activeFootnote.text}
                            </div>
                            <button
                              className="icon-btn"
                              style={{ width: 24, height: 24, minWidth: 24, padding: 0 }}
                              onClick={() => setActiveFootnote(null)}
                              aria-label="Fechar nota de rodapé"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}

                        {note && (
                          <div className="inline-note-card">
                            <div>
                              <strong style={{ color: 'var(--accent-strong)', marginRight: 6 }}>
                                Nota:
                              </strong>
                              {note.content}
                            </div>
                            <button
                              className="btn-ghost"
                              style={{ padding: '3px 8px', fontSize: 11.5 }}
                              onClick={() => onOpenNoteEditor(verse)}
                            >
                              Editar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="paragraph-flow">
                  {activeFootnote && (
                    <div className="footnote-inline-box" role="note" style={{ marginBottom: 16 }}>
                      <div>
                        <strong>
                          [{activeFootnote.label}] {activeFootnote.ref}
                        </strong>
                        {activeFootnote.text}
                      </div>
                      <button
                        className="icon-btn"
                        style={{ width: 24, height: 24, minWidth: 24, padding: 0 }}
                        onClick={() => setActiveFootnote(null)}
                        aria-label="Fechar nota de rodapé"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {chapterData.v.map(verse => {
                    const key = makeVerseKey(bookData.id, chapterData.n, verse.n);
                    const hl = study.highlights[key];
                    const isBookmarked = !!study.bookmarks[key];
                    const note = study.notes[key];
                    const isSelected = selectedVerses.includes(verse.n);
                    const isFlashed = flashedVerse === verse.n;

                    return (
                      <span key={verse.n}>
                        {verse.h && <span className="section-heading">{verse.h}</span>}
                        <span
                          id={`verse-${verse.n}`}
                          className={`verse-inline ${hl ? `hl-${hl.color}` : ''} ${
                            isSelected ? 'selected' : ''
                          } ${isFlashed ? 'flash-target' : ''}`}
                          onClick={() => {
                            if (!isInterlinearInline) toggleVerseSelection(verse.n);
                          }}
                          style={isInterlinearInline ? { cursor: 'default' } : undefined}
                        >
                        {isInterlinearInline ? (
                          <button
                            type="button"
                            className="verse-num-btn"
                            onClick={e => {
                              e.stopPropagation();
                              toggleVerseSelection(verse.n);
                            }}
                            title="Clique no número para destacar, favoritar ou anotar"
                          >
                            {verse.n}
                          </button>
                        ) : (
                          <sup className="verse-num">{verse.n}</sup>
                        )}

                        {isInterlinearInline
                          ? renderInterlinearVerseContent(verse)
                          : renderVerseContent(verse)}

                        {(isBookmarked || note) && (
                          <span className="verse-indicators">
                            {isBookmarked && (
                              <Bookmark
                                size={12}
                                fill="currentColor"
                                style={{ color: 'var(--accent)' }}
                              />
                            )}
                            {note && (
                              <button
                                type="button"
                                className="verse-badge-icon"
                                title={note.content}
                                onClick={e => {
                                  e.stopPropagation();
                                  onOpenNoteEditor(verse);
                                }}
                              >
                                <StickyNote size={10} />
                              </button>
                            )}
                          </span>
                        )}{' '}
                        </span>
                      </span>
                    );
                  })}
                </div>
              )}
            </article>

            {settings.showFootnotes && chapterData.fn && chapterData.fn.length > 0 && (
              <section className="chapter-footnotes" aria-label="Notas de rodapé">
                <h3>Notas de Rodapé ({chapterData.fn.length})</h3>
                <ul className="footnote-list">
                  {chapterData.fn.map(fn => (
                    <li key={fn.label}>
                      <span className="footnote-ref-tag">
                        [{fn.label}] {fn.ref}
                      </span>
                      {fn.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <nav className="chapter-nav-footer" aria-label="Navegação entre capítulos">
              <button
                className="chapter-nav-btn prev"
                disabled={!prevTarget}
                onClick={() => prevTarget && onNavigate(prevTarget.bookId, prevTarget.chapter)}
              >
                <span className="chapter-nav-dir">
                  <ChevronLeft size={14} />
                  Anterior
                </span>
                <span className="chapter-nav-label">
                  {prevTarget ? `${prevTarget.bookName} ${prevTarget.chapter}` : 'Início da Bíblia'}
                </span>
              </button>

              <button
                className="chapter-nav-btn next"
                disabled={!nextTarget}
                onClick={() => nextTarget && onNavigate(nextTarget.bookId, nextTarget.chapter)}
              >
                <span className="chapter-nav-dir">
                  Próximo
                  <ChevronRight size={14} />
                </span>
                <span className="chapter-nav-label">
                  {nextTarget ? `${nextTarget.bookName} ${nextTarget.chapter}` : 'Fim da Bíblia'}
                </span>
              </button>
            </nav>
          </>
        )}
      </div>

      {/* Floating Multi-Verse Selection Bar */}
      {selectedVerseObjects.length > 0 && (
        <div className="selection-bar" role="toolbar" aria-label="Ações dos versículos selecionados">
          <span className="selection-ref">{selectionLabel}</span>

          <div className="color-swatches">
            {HIGHLIGHT_OPTIONS.map(opt => (
              <button
                key={opt.color}
                className={`swatch-btn swatch-${opt.color} ${
                  activeSelectionColor === opt.color ? 'active' : ''
                }`}
                title={`Destacar (${opt.label})`}
                aria-label={`Destacar com ${opt.label}`}
                onClick={() => {
                  onHighlightVerses(
                    selectedVerseObjects,
                    activeSelectionColor === opt.color ? null : opt.color
                  );
                }}
              />
            ))}
            <button
              className="swatch-btn swatch-clear"
              title="Remover destaque"
              aria-label="Remover destaque"
              onClick={() => onHighlightVerses(selectedVerseObjects, null)}
            >
              <X size={11} />
            </button>
          </div>

          <button
            className={`bar-action-btn ${isAllSelectedBookmarked ? 'active' : ''}`}
            onClick={() => onToggleBookmarkVerses(selectedVerseObjects)}
            title="Favoritar versículo(s)"
          >
            <Bookmark size={14} fill={isAllSelectedBookmarked ? 'currentColor' : 'none'} />
            <span>{isAllSelectedBookmarked ? 'Favorito' : 'Favoritar'}</span>
          </button>

          {selectedVerseObjects.length === 1 && (
            <button
              className="bar-action-btn"
              onClick={() => onOpenNoteEditor(selectedVerseObjects[0])}
              title="Adicionar ou editar anotação"
            >
              <StickyNote size={14} />
              <span>Nota</span>
            </button>
          )}

          <button
            className="bar-action-btn"
            onClick={() => {
              onCopyVerses(selectedVerseObjects);
              setSelectedVerses([]);
            }}
            title="Copiar versículo(s) com referência"
          >
            <Copy size={14} />
            <span>Copiar</span>
          </button>

          <button
            className="bar-action-btn"
            style={{ padding: '0 6px' }}
            onClick={() => setSelectedVerses([])}
            title="Limpar seleção"
            aria-label="Limpar seleção"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </main>
  );
}

export { getVersePlainText };
