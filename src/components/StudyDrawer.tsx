import { useMemo, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { BookMeta, HighlightColor, UserStudyData } from '../types/bible';
import { makeChapterKey } from '../lib/storage';

type StudyTab = 'bookmarks' | 'highlights' | 'notes' | 'progress';

interface StudyDrawerProps {
  books: BookMeta[];
  totalChapters: number;
  study: UserStudyData;
  onNavigate: (bookId: string, chapter: number, verse?: number) => void;
  onRemoveBookmark: (key: string) => void;
  onRemoveHighlight: (key: string) => void;
  onRemoveNote: (key: string) => void;
  onClose: () => void;
}

const COLOR_LABELS: Record<HighlightColor, string> = {
  amber: 'Âmbar',
  sage: 'Sálvia',
  sky: 'Celeste',
  rose: 'Rosa',
  lavender: 'Lavanda',
};

export function StudyDrawer({
  books,
  totalChapters,
  study,
  onNavigate,
  onRemoveBookmark,
  onRemoveHighlight,
  onRemoveNote,
  onClose,
}: StudyDrawerProps) {
  const [tab, setTab] = useState<StudyTab>('bookmarks');
  const [colorFilter, setColorFilter] = useState<HighlightColor | 'all'>('all');

  const bookmarksList = useMemo(
    () => Object.values(study.bookmarks).sort((a, b) => b.createdAt - a.createdAt),
    [study.bookmarks]
  );

  const highlightsList = useMemo(() => {
    const all = Object.values(study.highlights).sort((a, b) => b.updatedAt - a.updatedAt);
    if (colorFilter === 'all') return all;
    return all.filter(h => h.color === colorFilter);
  }, [study.highlights, colorFilter]);

  const notesList = useMemo(
    () => Object.values(study.notes).sort((a, b) => b.updatedAt - a.updatedAt),
    [study.notes]
  );

  const stats = useMemo(() => {
    let atTotal = 0;
    let atRead = 0;
    let ntTotal = 0;
    let ntRead = 0;
    for (const b of books) {
      if (b.testament === 'AT') atTotal += b.chapters;
      else ntTotal += b.chapters;
      for (let c = 1; c <= b.chapters; c++) {
        if (study.readChapters[makeChapterKey(b.id, c)]) {
          if (b.testament === 'AT') atRead++;
          else ntRead++;
        }
      }
    }
    const readTotal = atRead + ntRead;
    return {
      readTotal,
      pctTotal: totalChapters > 0 ? Math.round((readTotal / totalChapters) * 100) : 0,
      atTotal,
      atRead,
      pctAT: atTotal > 0 ? Math.round((atRead / atTotal) * 100) : 0,
      ntTotal,
      ntRead,
      pctNT: ntTotal > 0 ? Math.round((ntRead / ntTotal) * 100) : 0,
    };
  }, [books, study.readChapters, totalChapters]);

  return (
    <div className="drawer-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <aside className="study-drawer" role="dialog" aria-label="Meus Estudos">
        <div className="drawer-header">
          <h2>Meus Estudos</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-tabs" role="tablist">
          <button
            className={`drawer-tab ${tab === 'bookmarks' ? 'active' : ''}`}
            onClick={() => setTab('bookmarks')}
          >
            Favoritos ({bookmarksList.length})
          </button>
          <button
            className={`drawer-tab ${tab === 'highlights' ? 'active' : ''}`}
            onClick={() => setTab('highlights')}
          >
            Destaques ({Object.keys(study.highlights).length})
          </button>
          <button
            className={`drawer-tab ${tab === 'notes' ? 'active' : ''}`}
            onClick={() => setTab('notes')}
          >
            Notas ({notesList.length})
          </button>
          <button
            className={`drawer-tab ${tab === 'progress' ? 'active' : ''}`}
            onClick={() => setTab('progress')}
          >
            Progresso
          </button>
        </div>

        <div className="drawer-body">
          {tab === 'bookmarks' && (
            <>
              {bookmarksList.length === 0 ? (
                <div className="empty-state">
                  Você ainda não favoritou nenhum versículo. Clique em qualquer versículo durante a leitura para salvar aqui.
                </div>
              ) : (
                bookmarksList.map(item => (
                  <div key={item.key} className="study-item-card">
                    <div className="study-item-top">
                      <button
                        className="study-item-ref"
                        onClick={() => {
                          onNavigate(item.bookId, item.chapter, item.verse);
                          onClose();
                        }}
                      >
                        {item.bookName} {item.chapter}:{item.verse}
                      </button>
                      <button
                        className="icon-btn"
                        style={{ width: 26, height: 26, minWidth: 26, padding: 0 }}
                        onClick={() => onRemoveBookmark(item.key)}
                        title="Remover favorito"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className="study-item-quote">“{item.text}”</p>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'highlights' && (
            <>
              <div className="pill-group" style={{ marginBottom: 12 }}>
                <button
                  className={`filter-pill ${colorFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setColorFilter('all')}
                >
                  Todas
                </button>
                {(Object.keys(COLOR_LABELS) as HighlightColor[]).map(c => (
                  <button
                    key={c}
                    className={`filter-pill ${colorFilter === c ? 'active' : ''}`}
                    onClick={() => setColorFilter(c)}
                  >
                    {COLOR_LABELS[c]}
                  </button>
                ))}
              </div>

              {highlightsList.length === 0 ? (
                <div className="empty-state">
                  Nenhum destaque salvo{colorFilter !== 'all' ? ` na cor ${COLOR_LABELS[colorFilter]}` : ''}.
                </div>
              ) : (
                highlightsList.map(item => (
                  <div key={item.key} className={`study-item-card hl-${item.color}`}>
                    <div className="study-item-top">
                      <button
                        className="study-item-ref"
                        onClick={() => {
                          onNavigate(item.bookId, item.chapter, item.verse);
                          onClose();
                        }}
                      >
                        {item.bookName} {item.chapter}:{item.verse}
                      </button>
                      <button
                        className="icon-btn"
                        style={{ width: 26, height: 26, minWidth: 26, padding: 0 }}
                        onClick={() => onRemoveHighlight(item.key)}
                        title="Remover destaque"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className="study-item-quote">“{item.text}”</p>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'notes' && (
            <>
              {notesList.length === 0 ? (
                <div className="empty-state">
                  Nenhuma anotação criada. Clique em um versículo e escolha “Nota” para registrar seus estudos.
                </div>
              ) : (
                notesList.map(item => (
                  <div key={item.key} className="study-item-card">
                    <div className="study-item-top">
                      <button
                        className="study-item-ref"
                        onClick={() => {
                          onNavigate(item.bookId, item.chapter, item.verse);
                          onClose();
                        }}
                      >
                        {item.bookName} {item.chapter}:{item.verse}
                      </button>
                      <button
                        className="icon-btn"
                        style={{ width: 26, height: 26, minWidth: 26, padding: 0 }}
                        onClick={() => onRemoveNote(item.key)}
                        title="Excluir anotação"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className="study-item-quote" style={{ fontSize: 13.5, opacity: 0.85 }}>
                      “{item.verseText}”
                    </p>
                    <p className="study-item-note">{item.content}</p>
                  </div>
                ))
              )}
            </>
          )}

          {tab === 'progress' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="study-item-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5 }}>
                  <strong>Bíblia Completa</strong>
                  <span>
                    {stats.readTotal} / {totalChapters} ({stats.pctTotal}%)
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div className="progress-bar-fill" style={{ width: `${stats.pctTotal}%` }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginTop: 10 }}>
                  <span>Antigo Testamento</span>
                  <span>
                    {stats.atRead} / {stats.atTotal} ({stats.pctAT}%)
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div className="progress-bar-fill" style={{ width: `${stats.pctAT}%` }} />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginTop: 10 }}>
                  <span>Novo Testamento</span>
                  <span>
                    {stats.ntRead} / {stats.ntTotal} ({stats.pctNT}%)
                  </span>
                </div>
                <div className="progress-bar-track">
                  <div className="progress-bar-fill" style={{ width: `${stats.pctNT}%` }} />
                </div>
              </div>

              <div>
                <div className="category-label" style={{ paddingLeft: 2 }}>
                  Leituras Recentes
                </div>
                {study.history.length === 0 ? (
                  <div className="empty-state" style={{ padding: '16px 8px' }}>
                    Seu histórico de capítulos lidos aparecerá aqui.
                  </div>
                ) : (
                  study.history.map((h, idx) => (
                    <button
                      key={`${h.bookId}-${h.chapter}-${idx}`}
                      className="book-btn"
                      onClick={() => {
                        onNavigate(h.bookId, h.chapter);
                        onClose();
                      }}
                    >
                      <span>
                        {h.bookName} {h.chapter}
                      </span>
                      <span className="book-btn-meta">
                        {new Date(h.visitedAt).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
