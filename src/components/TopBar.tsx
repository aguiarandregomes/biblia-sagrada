import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  Languages,
  Maximize2,
  Minimize2,
  PanelLeft,
  Search,
  Type,
} from 'lucide-react';
import type { BookMeta, ReadingMode, ReadingSettings, TranslationId } from '../types/bible';
import { TRANSLATIONS, TRANSLATION_LIST } from '../lib/bibleApi';
import { makeChapterKey } from '../lib/storage';
import { AppearancePopover } from './AppearancePopover';

interface TopBarProps {
  currentBook?: BookMeta;
  currentChapter: number;
  readChapters: Record<string, number>;
  studyCount: number;
  sidebarOpen: boolean;
  focusMode: boolean;
  settings: ReadingSettings;
  onToggleSidebar: () => void;
  onSelectChapter: (bookId: string, chapter: number) => void;
  onOpenSearch: () => void;
  onOpenStudy: () => void;
  onToggleFocus: () => void;
  onUpdateSettings: (next: Partial<ReadingSettings>) => void;
}

export function TopBar({
  currentBook,
  currentChapter,
  readChapters,
  studyCount,
  sidebarOpen,
  focusMode,
  settings,
  onToggleSidebar,
  onSelectChapter,
  onOpenSearch,
  onOpenStudy,
  onToggleFocus,
  onUpdateSettings,
}: TopBarProps) {
  const [chapterPopoverOpen, setChapterPopoverOpen] = useState(false);
  const [versionPopoverOpen, setVersionPopoverOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const chapterPopoverRef = useRef<HTMLDivElement>(null);
  const versionPopoverRef = useRef<HTMLDivElement>(null);
  const appearanceAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!chapterPopoverOpen && !versionPopoverOpen && !appearanceOpen) return;
    function handleDown(e: MouseEvent) {
      const target = e.target as Node;
      if (chapterPopoverOpen && chapterPopoverRef.current && !chapterPopoverRef.current.contains(target)) {
        setChapterPopoverOpen(false);
      }
      if (versionPopoverOpen && versionPopoverRef.current && !versionPopoverRef.current.contains(target)) {
        setVersionPopoverOpen(false);
      }
      if (appearanceOpen && appearanceAnchorRef.current && !appearanceAnchorRef.current.contains(target)) {
        setAppearanceOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setChapterPopoverOpen(false);
        setVersionPopoverOpen(false);
        setAppearanceOpen(false);
      }
    }
    document.addEventListener('mousedown', handleDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [chapterPopoverOpen, versionPopoverOpen, appearanceOpen]);

  const activeTrans = TRANSLATIONS[settings.translation];
  const origLangLabel = currentBook?.testament === 'NT' ? 'Grego' : 'Hebraico';
  const origSourceLabel =
    currentBook?.testament === 'NT' ? 'Grego Koiné (SBLGNT)' : 'Hebraico (WLC)';

  const versionButtonLabel =
    settings.readingMode === 'parallel'
      ? `${activeTrans.abbr} • Paralelo`
      : settings.readingMode === 'original_cards'
        ? origLangLabel
        : activeTrans.abbr;

  const displayOptions: { id: ReadingMode; title: string; subtitle: string }[] = [
    {
      id: 'pt',
      title: 'Somente Português',
      subtitle: `Leitura limpa na tradução ${activeTrans.name}`,
    },
    {
      id: 'parallel',
      title: `Paralelo (PT + ${origLangLabel})`,
      subtitle: `${activeTrans.abbr} e ${origSourceLabel} lado a lado`,
    },
    {
      id: 'original_cards',
      title: `Original (${origLangLabel})`,
      subtitle: `Cartões palavra por palavra em ${origSourceLabel} com Strong`,
    },
  ];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className={`icon-btn ${sidebarOpen ? 'active' : ''}`}
          onClick={onToggleSidebar}
          title={sidebarOpen ? 'Ocultar livros' : 'Mostrar livros'}
          aria-label="Alternar barra lateral de livros"
        >
          <PanelLeft size={18} />
        </button>

        {currentBook && (
          <div className="popover-anchor" ref={chapterPopoverRef}>
            <button
              className="location-pill"
              onClick={() => {
                setChapterPopoverOpen(v => !v);
                setVersionPopoverOpen(false);
                setAppearanceOpen(false);
              }}
              aria-expanded={chapterPopoverOpen}
            >
              <span>
                {currentBook.name} {currentChapter}
              </span>
              <ChevronDown size={15} style={{ color: 'var(--text-muted)' }} />
            </button>

            {chapterPopoverOpen && (
              <div className="popover-card align-left" role="dialog" aria-label="Escolher capítulo">
                <div className="control-label">
                  <span>{currentBook.name}</span>
                  <span>{currentBook.chapters} capítulos</span>
                </div>
                <div
                  className="chapter-grid"
                  style={{ maxHeight: 280, overflowY: 'auto', margin: 0 }}
                >
                  {Array.from({ length: currentBook.chapters }, (_, i) => {
                    const num = i + 1;
                    const isRead = !!readChapters[makeChapterKey(currentBook.id, num)];
                    return (
                      <button
                        key={num}
                        className={`chapter-cell ${num === currentChapter ? 'active' : ''} ${
                          isRead ? 'read' : ''
                        }`}
                        onClick={() => {
                          onSelectChapter(currentBook.id, num);
                          setChapterPopoverOpen(false);
                        }}
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="popover-anchor" ref={versionPopoverRef}>
          <button
            className={`version-pill ${
              settings.readingMode === 'parallel' || settings.readingMode === 'original_cards'
                ? 'is-original'
                : ''
            }`}
            onClick={() => {
              setVersionPopoverOpen(v => !v);
              setChapterPopoverOpen(false);
              setAppearanceOpen(false);
            }}
            aria-expanded={versionPopoverOpen}
            title="Alternar tradução (BLIVRE / NVI) ou modo de exibição (PT-BR, Paralelo ou Original)"
          >
            <span>{versionButtonLabel}</span>
            <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
          </button>

          {versionPopoverOpen && (
            <div className="popover-card align-left version-menu" role="menu" aria-label="Escolher tradução ou idioma">
              <div className="control-label">Tradução (PT-BR)</div>
              <div className="version-option-list">
                {TRANSLATION_LIST.map(tr => {
                  const isActive = settings.translation === tr.id;
                  return (
                    <button
                      key={tr.id}
                      role="menuitemradio"
                      aria-checked={isActive}
                      className={`version-option-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        onUpdateSettings({ translation: tr.id as TranslationId });
                        setVersionPopoverOpen(false);
                      }}
                    >
                      <div className="version-option-text">
                        <span className="version-option-title">
                          {tr.name} <span className="version-abbr-tag">{tr.abbr}</span>
                        </span>
                        <span className="version-option-sub">{tr.subtitle}</span>
                      </div>
                      {isActive && <Check size={15} style={{ color: 'var(--accent-strong)', flexShrink: 0 }} />}
                    </button>
                  );
                })}
              </div>

              <div className="version-menu-divider" />

              <div className="control-label">Modo de Exibição</div>
              <div className="version-option-list">
                {displayOptions.map(opt => {
                  const isActive =
                    settings.readingMode === opt.id ||
                    (opt.id === 'pt' && settings.readingMode === 'interlinear');
                  return (
                    <button
                      key={opt.id}
                      role="menuitemradio"
                      aria-checked={isActive}
                      className={`version-option-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        onUpdateSettings({ readingMode: opt.id });
                        setVersionPopoverOpen(false);
                      }}
                    >
                      <div className="version-option-text">
                        <span className="version-option-title">{opt.title}</span>
                        <span className="version-option-sub">{opt.subtitle}</span>
                      </div>
                      {isActive && <Check size={15} style={{ color: 'var(--accent-strong)', flexShrink: 0 }} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          role="switch"
          aria-checked={settings.readingMode === 'interlinear'}
          className={`il-toggle-pill ${settings.readingMode === 'interlinear' ? 'is-on' : ''}`}
          onClick={() =>
            onUpdateSettings({
              readingMode: settings.readingMode === 'interlinear' ? 'pt' : 'interlinear',
            })
          }
          title={
            settings.readingMode === 'interlinear'
              ? 'Desativar modo Interlinear'
              : 'Ativar modo Interlinear (clique nas palavras em português para ver Hebraico/Grego e Strong)'
          }
        >
          <Languages size={15} />
          <span className="il-toggle-label">Interlinear</span>
          <span className="il-switch-track" aria-hidden="true">
            <span className="il-switch-thumb" />
          </span>
        </button>

        <button className="search-trigger" onClick={onOpenSearch} title="Buscar versículos ou Dicionário Strong (Ctrl+K)">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Search size={15} />
            <span className="search-placeholder">Buscar</span>
          </span>
          <span className="kbd-hint">Ctrl K</span>
        </button>

        <button className="icon-btn" onClick={onOpenStudy} title="Meus Estudos (Favoritos, Destaques e Notas)">
          <Bookmark size={17} />
          {studyCount > 0 && <span className="badge-count">{studyCount}</span>}
        </button>

        <div className="popover-anchor" ref={appearanceAnchorRef}>
          <button
            className={`icon-btn ${appearanceOpen ? 'active' : ''}`}
            onClick={() => {
              setAppearanceOpen(v => !v);
              setChapterPopoverOpen(false);
              setVersionPopoverOpen(false);
            }}
            title="Aparência de leitura"
            aria-label="Aparência de leitura"
          >
            <Type size={17} />
          </button>
          {appearanceOpen && (
            <AppearancePopover
              settings={settings}
              onChange={onUpdateSettings}
            />
          )}
        </div>

        <button
          className={`icon-btn focus-toggle-btn ${focusMode ? 'active' : ''}`}
          onClick={onToggleFocus}
          title={focusMode ? 'Sair do modo foco' : 'Modo foco'}
          aria-label="Alternar modo foco"
        >
          {focusMode ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </button>
      </div>
    </header>
  );
}
