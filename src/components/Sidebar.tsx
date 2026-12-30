import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import type { BookMeta, Testament, TranslationId } from '../types/bible';
import { TRANSLATIONS, normalizeText } from '../lib/bibleApi';
import { makeChapterKey } from '../lib/storage';

interface SidebarProps {
  books: BookMeta[];
  translation: TranslationId;
  currentBookId: string;
  currentChapter: number;
  readChapters: Record<string, number>;
  totalChapters: number;
  isOpen: boolean;
  onCloseMobile: () => void;
  onSelectChapter: (bookId: string, chapter: number) => void;
}

export function Sidebar({
  books,
  translation,
  currentBookId,
  currentChapter,
  readChapters,
  totalChapters,
  isOpen,
  onCloseMobile,
  onSelectChapter,
}: SidebarProps) {
  const currentBook = books.find(b => b.id === currentBookId);
  const [testament, setTestament] = useState<Testament>(currentBook?.testament || 'AT');
  const [filter, setFilter] = useState('');
  const [expandedBookId, setExpandedBookId] = useState<string | null>(currentBookId);

  const filteredBooks = useMemo(() => {
    const q = normalizeText(filter);
    if (q) {
      return books.filter(
        b =>
          normalizeText(b.name).includes(q) ||
          normalizeText(b.abbr).includes(q) ||
          normalizeText(b.category).includes(q)
      );
    }
    return books.filter(b => b.testament === testament);
  }, [books, testament, filter]);

  const groupedBooks = useMemo(() => {
    const map = new Map<string, BookMeta[]>();
    for (const b of filteredBooks) {
      const list = map.get(b.category) || [];
      list.push(b);
      map.set(b.category, list);
    }
    return [...map.entries()];
  }, [filteredBooks]);

  const readCount = Object.keys(readChapters).length;
  const pct = totalChapters > 0 ? Math.round((readCount / totalChapters) * 100) : 0;

  return (
    <>
      {isOpen && <div className="mobile-backdrop" onClick={onCloseMobile} />}
      <aside className={`sidebar ${isOpen ? '' : 'collapsed'}`} aria-label="Navegação de livros">
        <div className="sidebar-header">
          <div className="brand-row">
            <div className="brand-title">
              <div className="brand-mark">
                <BookOpen size={17} />
              </div>
              <div className="brand-text">
                <h1>Bíblia Sagrada</h1>
                <span>{TRANSLATIONS[translation].name} • 66 Livros</span>
              </div>
            </div>
            <button
              className="icon-btn"
              onClick={onCloseMobile}
              title="Recolher índice"
              aria-label="Recolher índice"
            >
              <X size={17} />
            </button>
          </div>

          <div className="testament-tabs" role="tablist">
            <button
              role="tab"
              aria-selected={testament === 'AT'}
              className={`testament-tab ${testament === 'AT' && !filter ? 'active' : ''}`}
              onClick={() => {
                setTestament('AT');
                setFilter('');
              }}
            >
              Antigo (39)
            </button>
            <button
              role="tab"
              aria-selected={testament === 'NT'}
              className={`testament-tab ${testament === 'NT' && !filter ? 'active' : ''}`}
              onClick={() => {
                setTestament('NT');
                setFilter('');
              }}
            >
              Novo (27)
            </button>
          </div>

          <div className="sidebar-filter">
            <Search size={14} className="filter-icon" />
            <input
              type="text"
              placeholder="Filtrar livro..."
              value={filter}
              onChange={e => setFilter(e.target.value)}
              aria-label="Filtrar livro"
            />
          </div>
        </div>

        <div className="sidebar-books">
          {groupedBooks.length === 0 ? (
            <div className="empty-state">Nenhum livro encontrado para “{filter}”.</div>
          ) : (
            groupedBooks.map(([category, list]) => (
              <div key={category}>
                <div className="category-label">{category}</div>
                {list.map(book => {
                  const isCurrentBook = book.id === currentBookId;
                  const isExpanded = expandedBookId === book.id;
                  let bookReadCount = 0;
                  for (let c = 1; c <= book.chapters; c++) {
                    if (readChapters[makeChapterKey(book.id, c)]) bookReadCount++;
                  }

                  return (
                    <div key={book.id} className="book-row">
                      <button
                        className={`book-btn ${isCurrentBook ? 'active' : ''}`}
                        onClick={() => {
                          if (book.chapters === 1) {
                            onSelectChapter(book.id, 1);
                            setExpandedBookId(book.id);
                          } else {
                            setExpandedBookId(isExpanded ? null : book.id);
                          }
                        }}
                        aria-expanded={isExpanded}
                      >
                        <span>{book.name}</span>
                        <span className="book-btn-meta">
                          {bookReadCount > 0 && (
                            <span
                              className="book-read-dot"
                              title={`${bookReadCount} de ${book.chapters} lidos`}
                            />
                          )}
                          <span>{book.chapters}</span>
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="chapter-grid" role="grid" aria-label={`Capítulos de ${book.name}`}>
                          {Array.from({ length: book.chapters }, (_, idx) => {
                            const chNum = idx + 1;
                            const isActive = isCurrentBook && chNum === currentChapter;
                            const isRead = !!readChapters[makeChapterKey(book.id, chNum)];
                            return (
                              <button
                                key={chNum}
                                className={`chapter-cell ${isActive ? 'active' : ''} ${isRead ? 'read' : ''}`}
                                onClick={() => onSelectChapter(book.id, chNum)}
                              >
                                {chNum}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="sidebar-footer">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Progresso de leitura</span>
            <strong>
              {readCount}/{totalChapters} ({pct}%)
            </strong>
          </div>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </aside>
    </>
  );
}
