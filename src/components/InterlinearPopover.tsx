import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { SelectedWordContext, StrongsDictionary } from '../types/bible';
import { formatHebrewWord, loadLexicon } from '../lib/originalApi';
import { getPtGloss } from '../lib/ptGlosses';

interface InterlinearPopoverProps {
  word: SelectedWordContext;
  anchorRect: DOMRect;
  showHebrewCantillation: boolean;
  onViewDetails: () => void;
  onClose: () => void;
}

export function InterlinearPopover({
  word,
  anchorRect,
  showHebrewCantillation,
  onViewDetails,
  onClose,
}: InterlinearPopoverProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [dict, setDict] = useState<StrongsDictionary | null>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: anchorRect.bottom + 8,
    left: anchorRect.left,
  });

  useEffect(() => {
    let active = true;
    loadLexicon(word.lang)
      .then(d => {
        if (active) setDict(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [word.lang]);

  useLayoutEffect(() => {
    const el = cardRef.current;
    const cardW = el ? el.offsetWidth : 340;
    const cardH = el ? el.offsetHeight : 230;
    const pad = 12;

    let left = anchorRect.left;
    if (left + cardW > window.innerWidth - pad) {
      left = Math.max(pad, window.innerWidth - cardW - pad);
    }
    if (left < pad) left = pad;

    let top = anchorRect.bottom + 8;
    if (top + cardH > window.innerHeight - pad) {
      top = Math.max(pad, anchorRect.top - cardH - 8);
    }
    setPos({ top, left });
  }, [anchorRect, dict]);

  useEffect(() => {
    function handleDown(e: MouseEvent) {
      const target = e.target as HTMLElement | null;
      if (cardRef.current?.contains(target)) return;
      if (target?.closest('.interlinear-phrase-btn')) return;
      onClose();
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const entry = word.strong && dict ? dict[word.strong] : null;
  const ptGloss = getPtGloss(word.strong);
  const displayScript =
    word.lang === 'he'
      ? formatHebrewWord(word.surface, showHebrewCantillation)
      : word.surface;

  const formattedPtHeadline = ptGloss
    ? ptGloss.replace(/,\s*/g, ' · ')
    : word.ptPhrase
      ? word.ptPhrase
      : entry?.k
        ? entry.k.split(',').slice(0, 3).join(' · ')
        : word.rawLemma;

  const shortDef = entry?.s
    ? entry.s.length > 155
      ? `${entry.s.slice(0, 155).trim()}…`
      : entry.s
    : null;

  return (
    <div
      ref={cardRef}
      className="il-popover-card"
      style={{ top: pos.top, left: pos.left }}
      role="dialog"
      aria-label={`Análise rápida de ${word.ptPhrase || displayScript}`}
    >
      <div className="il-popover-header">
        <div className="il-popover-word-group">
          <span
            className={`il-popover-script ${word.lang === 'he' ? 'script-he' : 'script-el'}`}
            dir={word.lang === 'he' ? 'rtl' : 'ltr'}
          >
            {displayScript}
          </span>
          <div className="il-popover-meta">
            {entry?.x && <span className="il-popover-translit">{entry.x}</span>}
            {word.ptPhrase && <span className="il-popover-pt">{word.ptPhrase}</span>}
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 26, height: 26, minWidth: 26, padding: 0 }}
          onClick={onClose}
          aria-label="Fechar"
        >
          <X size={14} />
        </button>
      </div>

      <div className="il-popover-body">
        <div className="il-eyebrow">SENTIDO NESTE VERSÍCULO</div>
        <div className="il-popover-headline">{formattedPtHeadline}</div>
        {shortDef && <p className="il-popover-desc">{shortDef}</p>}
      </div>

      <div className="il-popover-footer">
        <button type="button" className="il-details-btn" onClick={onViewDetails}>
          Ver detalhes
        </button>
        {word.strong && <span className="il-strong-subtle">{word.strong}</span>}
      </div>
    </div>
  );
}
