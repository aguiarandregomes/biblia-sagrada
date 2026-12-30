import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';
import type { BookMeta, TranslationId } from '../types/bible';
import { TRANSLATIONS, getVersePlainText, loadBook } from '../lib/bibleApi';
import { getTodayVerseRef } from '../lib/storage';

interface VerseOfDayBannerProps {
  books: BookMeta[];
  translation: TranslationId;
  onNavigate: (bookId: string, chapter: number, verse: number) => void;
  onDismiss: () => void;
}

export function VerseOfDayBanner({
  books,
  translation,
  onNavigate,
  onDismiss,
}: VerseOfDayBannerProps) {
  const ref = getTodayVerseRef();
  const [verseText, setVerseText] = useState<string | null>(null);
  const book = books.find(b => b.id === ref.bookId);

  useEffect(() => {
    let active = true;
    loadBook(ref.bookId, translation)
      .then(data => {
        if (!active) return;
        const ch = data.chapters.find(c => c.n === ref.chapter);
        const v = ch?.v.find(item => item.n === ref.verse);
        if (v) setVerseText(getVersePlainText(v));
      })
      .catch(() => {
        // silent fallback
      });
    return () => {
      active = false;
    };
  }, [ref.bookId, ref.chapter, ref.verse, translation]);

  if (!verseText || !book) return null;

  return (
    <section className="vod-card" aria-label="Versículo do dia">
      <div className="vod-top">
        <span className="vod-eyebrow">
          <Sparkles size={13} />
          Versículo do Dia
        </span>
        <button
          className="icon-btn"
          style={{ width: 26, height: 26, minWidth: 26, padding: 0 }}
          onClick={onDismiss}
          title="Ocultar versículo do dia"
          aria-label="Ocultar versículo do dia"
        >
          <X size={14} />
        </button>
      </div>
      <p className="vod-quote">“{verseText}”</p>
      <div className="vod-footer">
        <strong>
          {book.name} {ref.chapter}:{ref.verse} ({TRANSLATIONS[translation].abbr})
        </strong>
        <button
          className="vod-link"
          onClick={() => onNavigate(ref.bookId, ref.chapter, ref.verse)}
        >
          Ler capítulo
          <ArrowRight size={13} />
        </button>
      </div>
    </section>
  );
}
