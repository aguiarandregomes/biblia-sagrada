import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  BibleManifest,
  BookData,
  HighlightColor,
  OriginalBookData,
  ReadingSettings,
  SelectedWordContext,
  StrongsDictionary,
  UserStudyData,
  VerseData,
} from './types/bible';
import { TRANSLATIONS, getVersePlainText, loadBook, loadManifest } from './lib/bibleApi';
import { loadLexicon, loadOriginalBook } from './lib/originalApi';
import {
  loadLastLocation,
  loadSettings,
  loadStudyData,
  makeChapterKey,
  makeVerseKey,
  saveLastLocation,
  saveSettings,
  saveStudyData,
} from './lib/storage';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Reader } from './components/Reader';
import { SearchModal } from './components/SearchModal';
import { StudyDrawer } from './components/StudyDrawer';
import { NoteModal } from './components/NoteModal';
import { InterlinearPopover } from './components/InterlinearPopover';
import { InterlinearSplitPanel } from './components/InterlinearSplitPanel';

function parseHashLocation(): { bookId: string; chapter: number; verse?: number } | null {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return null;
  const match = hash.match(/^([a-z0-9]+)\/(\d+)(?:#(\d+))?$/i);
  if (!match) return null;
  return {
    bookId: match[1].toLowerCase(),
    chapter: parseInt(match[2], 10),
    verse: match[3] ? parseInt(match[3], 10) : undefined,
  };
}

export default function App() {
  const [manifest, setManifest] = useState<BibleManifest | null>(null);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const initialLoc = useMemo<{ bookId: string; chapter: number; verse?: number }>(
    () => parseHashLocation() || loadLastLocation(),
    []
  );
  const [bookId, setBookId] = useState<string>(initialLoc.bookId);
  const [chapterNum, setChapterNum] = useState<number>(initialLoc.chapter);
  const [targetVerse, setTargetVerse] = useState<number | null>(initialLoc.verse ?? null);

  const [bookData, setBookData] = useState<BookData | null>(null);
  const [loadingBook, setLoadingBook] = useState(true);

  const [originalBook, setOriginalBook] = useState<OriginalBookData | null>(null);
  const [activeLexicon, setActiveLexicon] = useState<StrongsDictionary | null>(null);
  const [loadingOriginal, setLoadingOriginal] = useState(false);

  const [settings, setSettings] = useState<ReadingSettings>(() => loadSettings());
  const [study, setStudy] = useState<UserStudyData>(() => loadStudyData());

  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 820);
  const [focusMode, setFocusMode] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [studyOpen, setStudyOpen] = useState(false);
  const [noteEditingVerse, setNoteEditingVerse] = useState<VerseData | null>(null);

  // Video-style Interlinear states: quick floating popover -> docked split panel
  const [popoverState, setPopoverState] = useState<{
    word: SelectedWordContext;
    rect: DOMRect;
  } | null>(null);
  const [splitWord, setSplitWord] = useState<SelectedWordContext | null>(null);
  const [directStrongCode, setDirectStrongCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Apply theme attribute to document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    saveSettings(settings);
  }, [settings]);

  // Persist study data
  useEffect(() => {
    saveStudyData(study);
  }, [study]);

  // Load manifest once
  useEffect(() => {
    loadManifest()
      .then(data => {
        setManifest(data);
        const found = data.books.find(b => b.id === bookId);
        if (!found) {
          setBookId('gen');
          setChapterNum(1);
        } else if (chapterNum < 1 || chapterNum > found.chapters) {
          setChapterNum(1);
        }
      })
      .catch(err => setManifestError(err.message));
  }, []);

  // Load current book JSON whenever bookId or translation changes
  useEffect(() => {
    let active = true;
    setLoadingBook(true);
    loadBook(bookId, settings.translation)
      .then(data => {
        if (!active) return;
        setBookData(data);
        setLoadingBook(false);
      })
      .catch(() => {
        if (active) setLoadingBook(false);
      });
    return () => {
      active = false;
    };
  }, [bookId, settings.translation]);

  // Lazy-load Hebrew/Greek original book + Strong's lexicon when Interlinear or Parallel is active
  useEffect(() => {
    if (settings.readingMode === 'pt') {
      setPopoverState(null);
      return;
    }
    let active = true;
    setLoadingOriginal(true);
    loadOriginalBook(bookId)
      .then(data => {
        if (!active) return;
        setOriginalBook(data);
        setLoadingOriginal(false);
        return loadLexicon(data.lang).then(lex => {
          if (active) setActiveLexicon(lex);
        });
      })
      .catch(() => {
        if (active) setLoadingOriginal(false);
      });
    return () => {
      active = false;
    };
  }, [bookId, settings.readingMode]);

  // Sync URL hash, last location, page title, and recent history
  useEffect(() => {
    if (!manifest) return;
    const book = manifest.books.find(b => b.id === bookId);
    if (!book) return;

    saveLastLocation({ bookId, chapter: chapterNum });
    document.title = `${book.name} ${chapterNum} (${TRANSLATIONS[settings.translation].abbr}) — Bíblia Sagrada`;

    const desiredHash = `#/${bookId}/${chapterNum}`;
    if (!window.location.hash.startsWith(desiredHash)) {
      window.history.replaceState(null, '', desiredHash);
    }

    setStudy(prev => {
      const filtered = prev.history.filter(
        h => !(h.bookId === bookId && h.chapter === chapterNum)
      );
      const nextHistory = [
        { bookId, bookName: book.name, chapter: chapterNum, visitedAt: Date.now() },
        ...filtered,
      ].slice(0, 20);
      return { ...prev, history: nextHistory };
    });
  }, [bookId, chapterNum, manifest, settings.translation]);

  // Respond to browser hash changes
  useEffect(() => {
    function onHashChange() {
      const parsed = parseHashLocation();
      if (parsed) {
        setBookId(parsed.bookId);
        setChapterNum(parsed.chapter);
        if (parsed.verse) setTargetVerse(parsed.verse);
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const currentBookMeta = useMemo(
    () => manifest?.books.find(b => b.id === bookId),
    [manifest, bookId]
  );

  const chapterData = useMemo(() => {
    if (!bookData || bookData.id !== bookId) return null;
    return bookData.chapters.find(c => c.n === chapterNum) || bookData.chapters[0] || null;
  }, [bookData, bookId, chapterNum]);

  const originalChapter = useMemo(() => {
    if (!originalBook || originalBook.id !== bookId) return null;
    return originalBook.chapters.find(c => c.n === chapterNum) || null;
  }, [originalBook, bookId, chapterNum]);

  const { prevTarget, nextTarget } = useMemo(() => {
    if (!manifest) return { prevTarget: null, nextTarget: null };
    const idx = manifest.books.findIndex(b => b.id === bookId);
    if (idx === -1) return { prevTarget: null, nextTarget: null };
    const cur = manifest.books[idx];

    let prev = null;
    if (chapterNum > 1) {
      prev = { bookId: cur.id, bookName: cur.name, chapter: chapterNum - 1 };
    } else if (idx > 0) {
      const prevBook = manifest.books[idx - 1];
      prev = { bookId: prevBook.id, bookName: prevBook.name, chapter: prevBook.chapters };
    }

    let next = null;
    if (chapterNum < cur.chapters) {
      next = { bookId: cur.id, bookName: cur.name, chapter: chapterNum + 1 };
    } else if (idx < manifest.books.length - 1) {
      const nextBook = manifest.books[idx + 1];
      next = { bookId: nextBook.id, bookName: nextBook.name, chapter: 1 };
    }

    return { prevTarget: prev, nextTarget: next };
  }, [manifest, bookId, chapterNum]);

  const navigateTo = useCallback((nextBookId: string, nextChapter: number, verse?: number) => {
    setBookId(nextBookId);
    setChapterNum(nextChapter);
    setTargetVerse(verse ?? null);
    setPopoverState(null);
    if (window.innerWidth <= 820) {
      setSidebarOpen(false);
    }
  }, []);

  const isSplitOpen = !!(splitWord || directStrongCode);

  // Global keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(v => !v);
        return;
      }

      if (inInput || searchOpen || studyOpen || noteEditingVerse) {
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'ArrowLeft' && prevTarget && !popoverState && !isSplitOpen) {
        navigateTo(prevTarget.bookId, prevTarget.chapter);
      } else if (e.key === 'ArrowRight' && nextTarget && !popoverState && !isSplitOpen) {
        navigateTo(nextTarget.bookId, nextTarget.chapter);
      } else if (e.key === 'Escape') {
        if (popoverState) setPopoverState(null);
        else if (isSplitOpen) {
          setSplitWord(null);
          setDirectStrongCode(null);
        } else if (focusMode) {
          setFocusMode(false);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    searchOpen,
    studyOpen,
    noteEditingVerse,
    popoverState,
    isSplitOpen,
    prevTarget,
    nextTarget,
    navigateTo,
    focusMode,
  ]);

  const updateSettings = useCallback((patch: Partial<ReadingSettings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
  }, []);

  const toggleReadChapter = useCallback(
    (bId: string, ch: number) => {
      const key = makeChapterKey(bId, ch);
      setStudy(prev => {
        const next = { ...prev.readChapters };
        if (next[key]) {
          delete next[key];
          showToast('Capítulo desmarcado');
        } else {
          next[key] = Date.now();
          showToast('Capítulo marcado como lido');
        }
        return { ...prev, readChapters: next };
      });
    },
    [showToast]
  );

  const highlightVerses = useCallback(
    (verses: VerseData[], color: HighlightColor | null) => {
      if (!bookData || !chapterData) return;
      setStudy(prev => {
        const next = { ...prev.highlights };
        for (const v of verses) {
          const key = makeVerseKey(bookData.id, chapterData.n, v.n);
          if (!color) {
            delete next[key];
          } else {
            next[key] = {
              key,
              bookId: bookData.id,
              bookName: bookData.name,
              chapter: chapterData.n,
              verse: v.n,
              color,
              text: getVersePlainText(v),
              updatedAt: Date.now(),
            };
          }
        }
        return { ...prev, highlights: next };
      });
    },
    [bookData, chapterData]
  );

  const toggleBookmarkVerses = useCallback(
    (verses: VerseData[]) => {
      if (!bookData || !chapterData) return;
      const allMarked = verses.every(
        v => !!study.bookmarks[makeVerseKey(bookData.id, chapterData.n, v.n)]
      );
      setStudy(prev => {
        const next = { ...prev.bookmarks };
        for (const v of verses) {
          const key = makeVerseKey(bookData.id, chapterData.n, v.n);
          if (allMarked) {
            delete next[key];
          } else {
            next[key] = {
              key,
              bookId: bookData.id,
              bookName: bookData.name,
              chapter: chapterData.n,
              verse: v.n,
              text: getVersePlainText(v),
              createdAt: Date.now(),
            };
          }
        }
        return { ...prev, bookmarks: next };
      });
      showToast(allMarked ? 'Removido dos favoritos' : 'Salvo nos favoritos');
    },
    [bookData, chapterData, study.bookmarks, showToast]
  );

  const copyVerses = useCallback(
    (verses: VerseData[]) => {
      if (!bookData || !chapterData || verses.length === 0) return;
      const nums = verses.map(v => v.n).sort((a, b) => a - b);
      const isContiguous = nums.every((n, i) => i === 0 || n === nums[i - 1] + 1);
      const refNums =
        nums.length === 1
          ? `${nums[0]}`
          : isContiguous
            ? `${nums[0]}-${nums[nums.length - 1]}`
            : nums.join(', ');
      const body =
        verses.length === 1
          ? `“${getVersePlainText(verses[0])}”`
          : verses.map(v => `${v.n} ${getVersePlainText(v)}`).join('\n');
      const formatted = `${body}\n— ${bookData.name} ${chapterData.n}:${refNums} (${TRANSLATIONS[settings.translation].citation})`;

      navigator.clipboard
        .writeText(formatted)
        .then(() => showToast('Versículo copiado!'))
        .catch(() => showToast('Não foi possível copiar para a área de transferência'));
    },
    [bookData, chapterData, settings.translation, showToast]
  );

  const saveNote = useCallback(
    (content: string) => {
      if (!bookData || !chapterData || !noteEditingVerse) return;
      const key = makeVerseKey(bookData.id, chapterData.n, noteEditingVerse.n);
      setStudy(prev => ({
        ...prev,
        notes: {
          ...prev.notes,
          [key]: {
            key,
            bookId: bookData.id,
            bookName: bookData.name,
            chapter: chapterData.n,
            verse: noteEditingVerse.n,
            verseText: getVersePlainText(noteEditingVerse),
            content,
            updatedAt: Date.now(),
          },
        },
      }));
      setNoteEditingVerse(null);
      showToast('Anotação salva');
    },
    [bookData, chapterData, noteEditingVerse, showToast]
  );

  const deleteNote = useCallback(() => {
    if (!bookData || !chapterData || !noteEditingVerse) return;
    const key = makeVerseKey(bookData.id, chapterData.n, noteEditingVerse.n);
    setStudy(prev => {
      const next = { ...prev.notes };
      delete next[key];
      return { ...prev, notes: next };
    });
    setNoteEditingVerse(null);
    showToast('Anotação removida');
  }, [bookData, chapterData, noteEditingVerse, showToast]);

  const handleClickInterlinearPhrase = useCallback(
    (word: SelectedWordContext, rect: DOMRect) => {
      // If split panel is already open, update it directly (like reference video 00:08+)
      if (splitWord || directStrongCode) {
        setDirectStrongCode(null);
        setSplitWord(word);
        setPopoverState(null);
      } else {
        // Otherwise show quick floating popover right below the clicked phrase (00:04-00:06)
        setPopoverState(prev =>
          prev?.word.phraseId === word.phraseId ? null : { word, rect }
        );
      }
    },
    [splitWord, directStrongCode]
  );

  const openSplitDetailsFromPopover = useCallback(() => {
    if (!popoverState) return;
    setDirectStrongCode(null);
    setSplitWord(popoverState.word);
    setPopoverState(null);
    // Auto-collapse left sidebar to give generous 50/50 split view (like reference video 00:07)
    setSidebarOpen(false);
  }, [popoverState]);

  const studyCount =
    Object.keys(study.bookmarks).length +
    Object.keys(study.highlights).length +
    Object.keys(study.notes).length;

  const activeStrongCode =
    directStrongCode || splitWord?.strong || popoverState?.word.strong || null;
  const activePhraseId = splitWord?.phraseId || popoverState?.word.phraseId || null;

  if (manifestError) {
    return (
      <div className="empty-state" style={{ paddingTop: 120 }}>
        <h2>Erro ao carregar a Bíblia</h2>
        <p>{manifestError}</p>
      </div>
    );
  }

  if (!manifest) {
    return (
      <div className="empty-state" style={{ paddingTop: 120 }}>
        Carregando Bíblia Sagrada...
      </div>
    );
  }

  const editingNoteKey =
    bookData && chapterData && noteEditingVerse
      ? makeVerseKey(bookData.id, chapterData.n, noteEditingVerse.n)
      : '';

  return (
    <div className={`app-shell ${focusMode ? 'focus-mode' : ''}`}>
      <Sidebar
        books={manifest.books}
        translation={settings.translation}
        currentBookId={bookId}
        currentChapter={chapterNum}
        readChapters={study.readChapters}
        totalChapters={manifest.totalChapters}
        isOpen={sidebarOpen && !focusMode}
        onCloseMobile={() => setSidebarOpen(false)}
        onSelectChapter={(bId, ch) => navigateTo(bId, ch)}
      />

      <div className="main-column">
        <TopBar
          currentBook={currentBookMeta}
          currentChapter={chapterNum}
          readChapters={study.readChapters}
          studyCount={studyCount}
          sidebarOpen={sidebarOpen && !focusMode}
          focusMode={focusMode}
          settings={settings}
          onToggleSidebar={() => {
            if (focusMode) {
              setFocusMode(false);
              setSidebarOpen(true);
            } else {
              setSidebarOpen(v => !v);
            }
          }}
          onSelectChapter={(bId, ch) => navigateTo(bId, ch)}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenStudy={() => setStudyOpen(true)}
          onToggleFocus={() => setFocusMode(v => !v)}
          onUpdateSettings={updateSettings}
        />

        <div className="workspace-split">
          <Reader
            books={manifest.books}
            bookData={bookData}
            chapterData={chapterData}
            originalBook={originalBook}
            originalChapter={originalChapter}
            activeLexicon={activeLexicon}
            loadingOriginal={loadingOriginal}
            activeStrongCode={activeStrongCode}
            activePhraseId={activePhraseId}
            loading={loadingBook}
            settings={settings}
            study={study}
            targetVerse={targetVerse}
            prevTarget={prevTarget}
            nextTarget={nextTarget}
            onNavigate={navigateTo}
            onToggleReadChapter={toggleReadChapter}
            onHighlightVerses={highlightVerses}
            onToggleBookmarkVerses={toggleBookmarkVerses}
            onOpenNoteEditor={v => setNoteEditingVerse(v)}
            onCopyVerses={copyVerses}
            onSelectOriginalWord={ctx => {
              setPopoverState(null);
              setDirectStrongCode(null);
              setSplitWord(ctx);
              setSidebarOpen(false);
            }}
            onClickInterlinearPhrase={handleClickInterlinearPhrase}
            onDismissVod={() => updateSettings({ showVerseOfDay: false })}
            onClearTargetVerse={() => setTargetVerse(null)}
          />

          {isSplitOpen && (
            <InterlinearSplitPanel
              books={manifest.books}
              translation={settings.translation}
              wordContext={splitWord}
              directStrongCode={directStrongCode}
              originalChapter={originalChapter}
              showHebrewCantillation={settings.showHebrewCantillation}
              onSelectWordInVerse={next => {
                setDirectStrongCode(null);
                setSplitWord(next);
              }}
              onNavigateVerse={(bId, ch, v) => {
                navigateTo(bId, ch, v);
              }}
              onClose={() => {
                setSplitWord(null);
                setDirectStrongCode(null);
              }}
            />
          )}
        </div>
      </div>

      {popoverState && (
        <InterlinearPopover
          word={popoverState.word}
          anchorRect={popoverState.rect}
          showHebrewCantillation={settings.showHebrewCantillation}
          onViewDetails={openSplitDetailsFromPopover}
          onClose={() => setPopoverState(null)}
        />
      )}

      {searchOpen && (
        <SearchModal
          books={manifest.books}
          translation={settings.translation}
          currentBookId={bookId}
          onNavigate={navigateTo}
          onOpenStrongCode={code => {
            setPopoverState(null);
            setSplitWord(null);
            setDirectStrongCode(code);
            setSidebarOpen(false);
          }}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {studyOpen && (
        <StudyDrawer
          books={manifest.books}
          totalChapters={manifest.totalChapters}
          study={study}
          onNavigate={navigateTo}
          onRemoveBookmark={key =>
            setStudy(prev => {
              const next = { ...prev.bookmarks };
              delete next[key];
              return { ...prev, bookmarks: next };
            })
          }
          onRemoveHighlight={key =>
            setStudy(prev => {
              const next = { ...prev.highlights };
              delete next[key];
              return { ...prev, highlights: next };
            })
          }
          onRemoveNote={key =>
            setStudy(prev => {
              const next = { ...prev.notes };
              delete next[key];
              return { ...prev, notes: next };
            })
          }
          onClose={() => setStudyOpen(false)}
        />
      )}

      {noteEditingVerse && bookData && chapterData && (
        <NoteModal
          referenceLabel={`${bookData.name} ${chapterData.n}:${noteEditingVerse.n}`}
          verseQuote={getVersePlainText(noteEditingVerse)}
          initialContent={study.notes[editingNoteKey]?.content || ''}
          hasExisting={!!study.notes[editingNoteKey]}
          onSave={saveNote}
          onDelete={deleteNote}
          onClose={() => setNoteEditingVerse(null)}
        />
      )}

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
