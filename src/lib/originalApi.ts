import type { OriginalBookData, OriginalLang, StrongsDictionary } from '../types/bible';

const originalBookCache = new Map<string, Promise<OriginalBookData>>();
const lexiconCache = new Map<OriginalLang, Promise<StrongsDictionary>>();
const concordanceCache = new Map<OriginalLang, Promise<Record<string, number[]>>>();
let countsPromise: Promise<Record<string, number>> | null = null;

export function loadOriginalBook(bookId: string): Promise<OriginalBookData> {
  let cached = originalBookCache.get(bookId);
  if (!cached) {
    cached = fetch(`/data/original/${bookId}.json`).then(res => {
      if (!res.ok) throw new Error(`Falha ao carregar texto original de ${bookId}.`);
      return res.json();
    });
    originalBookCache.set(bookId, cached);
  }
  return cached;
}

export function loadLexicon(lang: OriginalLang): Promise<StrongsDictionary> {
  let cached = lexiconCache.get(lang);
  if (!cached) {
    const file = lang === 'he' ? 'lexicon-hebrew.json' : 'lexicon-greek.json';
    cached = fetch(`/data/${file}`).then(res => {
      if (!res.ok) throw new Error(`Falha ao carregar dicionário Strong (${lang}).`);
      return res.json();
    });
    lexiconCache.set(lang, cached);
  }
  return cached;
}

export function loadStrongsCounts(): Promise<Record<string, number>> {
  if (!countsPromise) {
    countsPromise = fetch('/data/strongs-counts.json').then(res => {
      if (!res.ok) throw new Error('Falha ao carregar contagens Strong.');
      return res.json();
    });
  }
  return countsPromise;
}

export function loadConcordance(lang: OriginalLang): Promise<Record<string, number[]>> {
  let cached = concordanceCache.get(lang);
  if (!cached) {
    const file = lang === 'he' ? 'concordance-he.json' : 'concordance-el.json';
    cached = fetch(`/data/${file}`).then(res => {
      if (!res.ok) throw new Error(`Falha ao carregar ocorrências Strong (${lang}).`);
      return res.json();
    });
    concordanceCache.set(lang, cached);
  }
  return cached;
}

// Remove Hebrew cantillation marks (U+0591..U+05AF) while keeping vowel points (niqqud)
export function stripHebrewCantillation(text: string): string {
  return text.replace(/[\u0591-\u05AF]/g, '');
}

export function formatHebrewWord(text: string, showCantillation: boolean): string {
  return showCantillation ? text : stripHebrewCantillation(text);
}
