import type { ReadingSettings, UserStudyData } from '../types/bible';

const SETTINGS_KEY = 'biblia_settings_v1';
const STUDY_KEY = 'biblia_study_v1';
const LAST_LOC_KEY = 'biblia_last_loc_v1';

export const DEFAULT_SETTINGS: ReadingSettings = {
  translation: 'blivre',
  theme: 'paper',
  font: 'newsreader',
  fontSize: 19,
  lineSpacing: 'comfortable',
  layout: 'verses',
  showFootnotes: true,
  showVerseOfDay: true,
  readingMode: 'pt',
  showHebrewCantillation: true,
};

export const EMPTY_STUDY_DATA: UserStudyData = {
  highlights: {},
  bookmarks: {},
  notes: {},
  readChapters: {},
  history: [],
};

export function loadSettings(): ReadingSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (parsed.readingMode === 'original') {
      parsed.readingMode = 'interlinear';
    }
    if (parsed.translation !== 'blivre' && parsed.translation !== 'nvi') {
      parsed.translation = 'blivre';
    }
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ReadingSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStudyData(): UserStudyData {
  try {
    const raw = localStorage.getItem(STUDY_KEY);
    if (!raw) return EMPTY_STUDY_DATA;
    const parsed = JSON.parse(raw);
    return {
      highlights: parsed.highlights || {},
      bookmarks: parsed.bookmarks || {},
      notes: parsed.notes || {},
      readChapters: parsed.readChapters || {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return EMPTY_STUDY_DATA;
  }
}

export function saveStudyData(data: UserStudyData): void {
  try {
    localStorage.setItem(STUDY_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export interface LastLocation {
  bookId: string;
  chapter: number;
}

export function loadLastLocation(): LastLocation {
  try {
    const raw = localStorage.getItem(LAST_LOC_KEY);
    if (!raw) return { bookId: 'gen', chapter: 1 };
    const parsed = JSON.parse(raw);
    if (parsed?.bookId && typeof parsed?.chapter === 'number') {
      return parsed;
    }
    return { bookId: 'gen', chapter: 1 };
  } catch {
    return { bookId: 'gen', chapter: 1 };
  }
}

export function saveLastLocation(loc: LastLocation): void {
  try {
    localStorage.setItem(LAST_LOC_KEY, JSON.stringify(loc));
  } catch {
    // ignore
  }
}

export function makeVerseKey(bookId: string, chapter: number, verse: number): string {
  return `${bookId}:${chapter}:${verse}`;
}

export function makeChapterKey(bookId: string, chapter: number): string {
  return `${bookId}:${chapter}`;
}

export interface DailyVerseRef {
  bookId: string;
  chapter: number;
  verse: number;
}

const DAILY_VERSES: DailyVerseRef[] = [
  { bookId: 'psa', chapter: 23, verse: 1 },
  { bookId: 'jhn', chapter: 3, verse: 16 },
  { bookId: 'pro', chapter: 3, verse: 5 },
  { bookId: 'isa', chapter: 41, verse: 10 },
  { bookId: 'rom', chapter: 8, verse: 28 },
  { bookId: 'php', chapter: 4, verse: 6 },
  { bookId: 'psa', chapter: 119, verse: 105 },
  { bookId: 'jos', chapter: 1, verse: 9 },
  { bookId: 'mat', chapter: 11, verse: 28 },
  { bookId: 'psa', chapter: 46, verse: 1 },
  { bookId: 'jer', chapter: 29, verse: 11 },
  { bookId: '1co', chapter: 13, verse: 4 },
  { bookId: 'psa', chapter: 91, verse: 1 },
  { bookId: 'lam', chapter: 3, verse: 22 },
  { bookId: 'jhn', chapter: 14, verse: 6 },
  { bookId: 'psa', chapter: 27, verse: 1 },
  { bookId: 'rom', chapter: 12, verse: 2 },
  { bookId: 'mat', chapter: 6, verse: 33 },
  { bookId: 'psa', chapter: 121, verse: 1 },
  { bookId: 'php', chapter: 4, verse: 13 },
  { bookId: 'isa', chapter: 40, verse: 31 },
  { bookId: 'heb', chapter: 11, verse: 1 },
  { bookId: 'psa', chapter: 37, verse: 4 },
  { bookId: '2co', chapter: 5, verse: 17 },
  { bookId: 'jhn', chapter: 8, verse: 12 },
  { bookId: 'pro', chapter: 16, verse: 3 },
  { bookId: 'psa', chapter: 139, verse: 14 },
  { bookId: 'gal', chapter: 5, verse: 22 },
  { bookId: 'jas', chapter: 1, verse: 5 },
  { bookId: 'rev', chapter: 21, verse: 4 },
  { bookId: 'gen', chapter: 1, verse: 1 },
];

export function getTodayVerseRef(): DailyVerseRef {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
  );
  return DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
}
