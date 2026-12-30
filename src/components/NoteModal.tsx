import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';

interface NoteModalProps {
  referenceLabel: string;
  verseQuote: string;
  initialContent: string;
  hasExisting: boolean;
  onSave: (content: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function NoteModal({
  referenceLabel,
  verseQuote,
  initialContent,
  hasExisting,
  onSave,
  onDelete,
  onClose,
}: NoteModalProps) {
  const [content, setContent] = useState(initialContent);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="note-modal" role="dialog" aria-label={`Anotação para ${referenceLabel}`}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--accent)' }}>
              Anotação de Estudo
            </div>
            <h2 style={{ margin: '2px 0 0', fontFamily: "'Newsreader', serif", fontSize: 20 }}>
              {referenceLabel}
            </h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="note-quote-preview">“{verseQuote}”</div>

        <textarea
          autoFocus
          placeholder="Escreva sua reflexão, referência cruzada ou observação..."
          value={content}
          onChange={e => setContent(e.target.value)}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div>
            {hasExisting && (
              <button className="btn-danger" onClick={onDelete}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Trash2 size={14} />
                  Excluir
                </span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-ghost" onClick={onClose}>
              Cancelar
            </button>
            <button
              className="btn-primary"
              onClick={() => {
                const trimmed = content.trim();
                if (!trimmed) {
                  if (hasExisting) onDelete();
                  else onClose();
                } else {
                  onSave(trimmed);
                }
              }}
            >
              Salvar nota
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
