export type Testament = 'AT' | 'NT';

export interface BookMeta {
  id: string;
  order: number;
  name: string;
  fullTitle: string;
  abbr: string;
  testament: Testament;
  category: string;
  chapters: number;
  verseCounts: number[];
}

export interface BibleManifest {
  title: string;
  translation: string;
  language: string;
  totalBooks: number;
  totalChapters: number;
  totalVerses: number;
  totalFootnotes: number;
  books: BookMeta[];
}

export interface VerseSegment {
  t?: string;
  i?: 1;
  fn?: string;
}

export interface VerseData {
  n: number;
  t: string | VerseSegment[];
  h?: string;
}

export interface FootnoteData {
  label: string;
  verse: number;
  ref: string;
  text: string;
}

export interface ChapterData {
  n: number;
  title?: string;
  v: VerseData[];
  fn?: FootnoteData[];
}

export interface BookData {
  id: string;
  order: number;
  name: string;
  fullTitle: string;
  abbr: string;
  testament: Testament;
  category: string;
  chapters: ChapterData[];
}

export type SearchIndexEntry = [number, number, number, string]; // [bookIdx, chapter, verse, plainText]

export type ThemeMode = 'paper' | 'sepia' | 'night';
export type FontChoice = 'newsreader' | 'lora' | 'inter';
export type LayoutMode = 'verses' | 'paragraph';
export type LineSpacing = 'compact' | 'comfortable' | 'relaxed';
export type HighlightColor = 'amber' | 'sage' | 'sky' | 'rose' | 'lavender';
export type ReadingMode = 'pt' | 'interlinear' | 'parallel' | 'original_cards';
export type TranslationId = 'blivre' | 'nvi';

export interface ReadingSettings {
  translation: TranslationId;
  theme: ThemeMode;
  font: FontChoice;
  fontSize: number; // px (15..28)
  lineSpacing: LineSpacing;
  layout: LayoutMode;
  showFootnotes: boolean;
  showVerseOfDay: boolean;
  readingMode: ReadingMode;
  showHebrewCantillation: boolean;
}

export type OriginalLang = 'he' | 'el';

// Compact tuple: [surfaceText, strongCode, morphCode, lemmaOrRaw]
export type OriginalWordToken = [string, string, string, string];

export interface OriginalChapterData {
  n: number;
  title?: OriginalWordToken[];
  v: Record<string, OriginalWordToken[]>;
}

export interface OriginalBookData {
  id: string;
  lang: OriginalLang;
  source: string;
  chapters: OriginalChapterData[];
}

export interface StrongsEntry {
  l: string; // lemma
  x: string; // transliteration
  p?: string; // pronunciation
  d?: string; // derivation
  s?: string; // strongs_def
  k?: string; // kjv_def
}

export type StrongsDictionary = Record<string, StrongsEntry>;

export interface SelectedWordContext {
  lang: OriginalLang;
  surface: string;
  strong: string;
  morph: string;
  rawLemma: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  ptPhrase?: string;
  tokenIndex?: number;
  phraseId?: string;
}

export interface VerseRef {
  bookId: string;
  chapter: number;
  verse: number;
}

export interface HighlightItem {
  key: string; // `${bookId}:${chapter}:${verse}`
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  color: HighlightColor;
  text: string;
  updatedAt: number;
}

export interface BookmarkItem {
  key: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  createdAt: number;
}

export interface NoteItem {
  key: string;
  bookId: string;
  bookName: string;
  chapter: number;
  verse: number;
  verseText: string;
  content: string;
  updatedAt: number;
}

export interface HistoryItem {
  bookId: string;
  bookName: string;
  chapter: number;
  visitedAt: number;
}

export interface UserStudyData {
  highlights: Record<string, HighlightItem>;
  bookmarks: Record<string, BookmarkItem>;
  notes: Record<string, NoteItem>;
  readChapters: Record<string, number>; // `${bookId}:${chapter}` -> timestamp
  history: HistoryItem[];
}
