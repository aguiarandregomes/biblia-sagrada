import type {
  BibleManifest,
  BookData,
  BookMeta,
  SearchIndexEntry,
  TranslationId,
  VerseData,
} from '../types/bible';

export interface TranslationInfo {
  id: TranslationId;
  abbr: string;
  name: string;
  subtitle: string;
  citation: string;
}

export const TRANSLATIONS: Record<TranslationId, TranslationInfo> = {
  blivre: {
    id: 'blivre',
    abbr: 'BLIVRE',
    name: 'Bíblia Livre',
    subtitle: 'Tradução livre em português (Domínio Público)',
    citation: 'Bíblia Livre',
  },
  nvi: {
    id: 'nvi',
    abbr: 'NVI',
    name: 'Nova Versão Internacional',
    subtitle: 'Linguagem contemporânea com títulos e notas',
    citation: 'NVI',
  },
};

export const TRANSLATION_LIST: TranslationInfo[] = [TRANSLATIONS.blivre, TRANSLATIONS.nvi];

let manifestPromise: Promise<BibleManifest> | null = null;
const bookCache = new Map<string, Promise<BookData>>();
const searchIndexCache = new Map<TranslationId, Promise<SearchIndexEntry[]>>();

export function loadManifest(): Promise<BibleManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch('/data/manifest.json').then(res => {
      if (!res.ok) throw new Error('Falha ao carregar o índice da Bíblia.');
      return res.json();
    });
  }
  return manifestPromise;
}

export function loadBook(bookId: string, translation: TranslationId = 'blivre'): Promise<BookData> {
  const cacheKey = `${translation}:${bookId}`;
  let cached = bookCache.get(cacheKey);
  if (!cached) {
    const basePath = translation === 'nvi' ? '/data/nvi/books' : '/data/books';
    cached = fetch(`${basePath}/${bookId}.json`).then(res => {
      if (!res.ok) throw new Error(`Falha ao carregar o livro ${bookId} (${translation}).`);
      return res.json();
    });
    bookCache.set(cacheKey, cached);
  }
  return cached;
}

export function loadSearchIndex(
  translation: TranslationId = 'blivre'
): Promise<SearchIndexEntry[]> {
  let cached = searchIndexCache.get(translation);
  if (!cached) {
    const url =
      translation === 'nvi' ? '/data/nvi/search-index.json' : '/data/search-index.json';
    cached = fetch(url).then(res => {
      if (!res.ok) throw new Error('Falha ao carregar o índice de busca.');
      return res.json();
    });
    searchIndexCache.set(translation, cached);
  }
  return cached;
}

export function getVersePlainText(verse: VerseData): string {
  if (typeof verse.t === 'string') return verse.t;
  return verse.t
    .filter(seg => !seg.fn && seg.t)
    .map(seg => seg.t)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export interface ParsedReference {
  book: BookMeta;
  chapter: number;
  verse?: number;
  endVerse?: number;
}

// Parse Portuguese Bible references like "João 3:16", "sl 23", "1co 13:4-7", "Gn 1.1"
export function parseReference(input: string, books: BookMeta[]): ParsedReference | null {
  const cleaned = input.trim();
  if (!cleaned) return null;

  const match = cleaned.match(/^([1-3]?\s*[a-zA-ZÀ-ÿ]+(?:\s+[a-zA-ZÀ-ÿ]+)*?)\s+(\d+)(?:[:.,\s]+(\d+)(?:\s*[-–]\s*(\d+))?)?$/);
  if (!match) return null;

  const rawBook = normalizeText(match[1]).replace(/\s+/g, '');
  const chapter = parseInt(match[2], 10);
  const verse = match[3] ? parseInt(match[3], 10) : undefined;
  const endVerse = match[4] ? parseInt(match[4], 10) : undefined;

  if (isNaN(chapter) || chapter < 1) return null;

  // Find best matching book
  let bestBook: BookMeta | undefined;
  for (const b of books) {
    const normName = normalizeText(b.name).replace(/\s+/g, '');
    const normAbbr = normalizeText(b.abbr).replace(/\s+/g, '');
    if (normName === rawBook || normAbbr === rawBook || b.id === rawBook) {
      bestBook = b;
      break;
    }
  }
  if (!bestBook) {
    bestBook = books.find(b => {
      const normName = normalizeText(b.name).replace(/\s+/g, '');
      const normAbbr = normalizeText(b.abbr).replace(/\s+/g, '');
      return normName.startsWith(rawBook) || normAbbr.startsWith(rawBook);
    });
  }

  if (!bestBook) return null;
  if (chapter > bestBook.chapters) return null;

  const maxVerse = bestBook.verseCounts[chapter - 1] || 999;
  const validVerse = verse && verse >= 1 && verse <= maxVerse ? verse : undefined;
  const validEnd = endVerse && validVerse && endVerse >= validVerse ? Math.min(endVerse, maxVerse) : undefined;

  return {
    book: bestBook,
    chapter,
    verse: validVerse,
    endVerse: validEnd,
  };
}
