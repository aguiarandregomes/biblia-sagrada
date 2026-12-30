import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Search, X } from 'lucide-react';
import type { BookMeta, SearchIndexEntry, StrongsDictionary, TranslationId } from '../types/bible';
import { TRANSLATIONS, loadSearchIndex, normalizeText, parseReference } from '../lib/bibleApi';
import { loadLexicon } from '../lib/originalApi';
import { getPtGloss } from '../lib/ptGlosses';

type SearchTab = 'verses' | 'strongs';
type SearchScope = 'all' | 'AT' | 'NT' | 'current';
type StrongsScope = 'all' | 'he' | 'el';

interface SearchModalProps {
  books: BookMeta[];
  translation: TranslationId;
  currentBookId: string;
  onNavigate: (bookId: string, chapter: number, verse?: number) => void;
  onOpenStrongCode: (code: string) => void;
  onClose: () => void;
}

function highlightMatch(text: string, query: string) {
  const normQuery = normalizeText(query);
  if (normQuery.length < 2) return text;
  const words = normQuery.split(/\s+/).filter(w => w.length >= 2);
  if (words.length === 0) return text;

  const normText = normalizeText(text);
  const ranges: [number, number][] = [];
  for (const word of words) {
    let start = 0;
    while (start < normText.length) {
      const idx = normText.indexOf(word, start);
      if (idx === -1) break;
      ranges.push([idx, idx + word.length]);
      start = idx + word.length;
    }
  }
  if (ranges.length === 0) return text;

  const origIndices: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const stripped = text[i].normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    for (let k = 0; k < stripped.length; k++) {
      origIndices.push(i);
    }
  }

  const merged: [number, number][] = [];
  ranges.sort((a, b) => a[0] - b[0]);
  for (const [s, e] of ranges) {
    const os = origIndices[s] ?? s;
    const oe = (origIndices[e - 1] ?? e - 1) + 1;
    if (merged.length && os <= merged[merged.length - 1][1]) {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], oe);
    } else {
      merged.push([os, oe]);
    }
  }

  const out: React.ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([s, e], i) => {
    if (s > cursor) out.push(<span key={`t-${i}`}>{text.slice(cursor, s)}</span>);
    out.push(<mark key={`m-${i}`}>{text.slice(s, e)}</mark>);
    cursor = e;
  });
  if (cursor < text.length) out.push(<span key="tail">{text.slice(cursor)}</span>);
  return out;
}

export function SearchModal({
  books,
  translation,
  currentBookId,
  onNavigate,
  onOpenStrongCode,
  onClose,
}: SearchModalProps) {
  const [activeTab, setActiveTab] = useState<SearchTab>('verses');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [strongsScope, setStrongsScope] = useState<StrongsScope>('all');

  const [index, setIndex] = useState<SearchIndexEntry[] | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(true);
  const [limit, setLimit] = useState(50);

  const [lexH, setLexH] = useState<StrongsDictionary | null>(null);
  const [lexG, setLexG] = useState<StrongsDictionary | null>(null);
  const [loadingLex, setLoadingLex] = useState(false);

  const currentBookIdx = books.findIndex(b => b.id === currentBookId);
  const currentBook = books[currentBookIdx];

  // Auto-detect direct Strong's code input like "H430" or "G3056"
  const directStrongMatch = useMemo(() => {
    const m = query.trim().match(/^([HG])(\d{1,4})$/i);
    if (!m) return null;
    return `${m[1].toUpperCase()}${parseInt(m[2], 10)}`;
  }, [query]);

  useEffect(() => {
    let active = true;
    setLoadingIndex(true);
    loadSearchIndex(translation)
      .then(data => {
        if (active) {
          setIndex(data);
          setLoadingIndex(false);
        }
      })
      .catch(() => {
        if (active) setLoadingIndex(false);
      });
    return () => {
      active = false;
    };
  }, [translation]);

  // Load Strong's dictionaries lazily when switching to Strong's tab
  useEffect(() => {
    if (activeTab !== 'strongs') return;
    if (lexH && lexG) return;
    let active = true;
    setLoadingLex(true);
    Promise.all([loadLexicon('he'), loadLexicon('el')])
      .then(([h, g]) => {
        if (active) {
          setLexH(h);
          setLexG(g);
          setLoadingLex(false);
        }
      })
      .catch(() => {
        if (active) setLoadingLex(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab, lexH, lexG]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const parsedRef = useMemo(() => parseReference(query, books), [query, books]);

  const normalizedTexts = useMemo(() => {
    if (!index) return null;
    return index.map(entry => normalizeText(entry[3]));
  }, [index]);

  const { results, totalMatches } = useMemo(() => {
    if (activeTab !== 'verses' || !index || !normalizedTexts) {
      return { results: [], totalMatches: 0 };
    }
    const normQ = normalizeText(query);
    if (normQ.length < 2) return { results: [], totalMatches: 0 };

    const terms = normQ.split(/\s+/).filter(Boolean);
    const matched: SearchIndexEntry[] = [];
    let count = 0;

    for (let i = 0; i < index.length; i++) {
      const entry = index[i];
      const book = books[entry[0]];
      if (scope === 'AT' && book.testament !== 'AT') continue;
      if (scope === 'NT' && book.testament !== 'NT') continue;
      if (scope === 'current' && entry[0] !== currentBookIdx) continue;

      const text = normalizedTexts[i];
      let ok = true;
      for (let t = 0; t < terms.length; t++) {
        if (!text.includes(terms[t])) {
          ok = false;
          break;
        }
      }
      if (ok) {
        count++;
        if (matched.length < limit) {
          matched.push(entry);
        }
      }
    }

    return { results: matched, totalMatches: count };
  }, [activeTab, index, normalizedTexts, query, scope, books, currentBookIdx, limit]);

  // Strong's search results
  const strongsResults = useMemo(() => {
    if (activeTab !== 'strongs' || (!lexH && !lexG)) return [];
    const raw = query.trim();
    if (raw.length < 2) return [];
    const normQ = normalizeText(raw);
    const upperQ = raw.toUpperCase();

    const out: { code: string; lang: 'he' | 'el'; lemma: string; translit: string; pt: string | null; def: string }[] = [];

    const scan = (dict: StrongsDictionary | null, lang: 'he' | 'el') => {
      if (!dict) return;
      for (const [code, entry] of Object.entries(dict)) {
        const pt = getPtGloss(code);
        const exactCode = code === upperQ;
        const codeStarts = code.startsWith(upperQ);
        const matchTranslit = normalizeText(entry.x || '').includes(normQ);
        const matchPt = pt ? normalizeText(pt).includes(normQ) : false;
        const matchLemma = (entry.l || '').includes(raw);
        const matchDef =
          !exactCode &&
          (normalizeText(entry.s || '').includes(normQ) ||
            normalizeText(entry.k || '').includes(normQ));

        if (exactCode || codeStarts || matchTranslit || matchPt || matchLemma || matchDef) {
          out.push({
            code,
            lang,
            lemma: entry.l,
            translit: entry.x,
            pt,
            def: entry.s || entry.k || '',
          });
          if (out.length >= 60 && !exactCode) break;
        }
      }
    };

    if (strongsScope === 'all' || strongsScope === 'he') scan(lexH, 'he');
    if (strongsScope === 'all' || strongsScope === 'el') scan(lexG, 'el');

    // Prioritize exact code match and PT-BR gloss matches
    out.sort((a, b) => {
      if (a.code === upperQ) return -1;
      if (b.code === upperQ) return 1;
      const aPt = a.pt && normalizeText(a.pt).includes(normQ) ? 1 : 0;
      const bPt = b.pt && normalizeText(b.pt).includes(normQ) ? 1 : 0;
      return bPt - aPt;
    });

    return out.slice(0, 60);
  }, [activeTab, lexH, lexG, query, strongsScope]);

  useEffect(() => {
    setLimit(50);
  }, [query, scope, activeTab]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (directStrongMatch) {
        onOpenStrongCode(directStrongMatch);
        onClose();
      } else if (activeTab === 'verses' && parsedRef) {
        onNavigate(parsedRef.book.id, parsedRef.chapter, parsedRef.verse);
        onClose();
      }
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="search-modal" role="dialog" aria-label="Buscar na Bíblia e Dicionário Strong">
        <div className="search-input-row">
          <Search size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
          <input
            autoFocus
            type="text"
            placeholder={
              activeTab === 'verses'
                ? 'Busque palavras, referências (João 3:16) ou código Strong (H430, G3056)...'
                : 'Busque por Strong (H7965, G26), transliteração (shalom, logos) ou significado...'
            }
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {query && (
            <button
              className="icon-btn"
              style={{ width: 28, height: 28, minWidth: 28, padding: 0 }}
              onClick={() => setQuery('')}
              aria-label="Limpar busca"
            >
              <X size={15} />
            </button>
          )}
          <button className="btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }} onClick={onClose}>
            Esc
          </button>
        </div>

        <div className="search-mode-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'verses'}
            className={`search-mode-tab ${activeTab === 'verses' ? 'active' : ''}`}
            onClick={() => setActiveTab('verses')}
          >
            Versículos • {TRANSLATIONS[translation].abbr}
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'strongs'}
            className={`search-mode-tab ${activeTab === 'strongs' ? 'active' : ''}`}
            onClick={() => setActiveTab('strongs')}
          >
            Dicionário Strong (14.197)
          </button>
        </div>

        <div className="search-filters">
          {activeTab === 'verses' ? (
            <>
              <div className="pill-group">
                <button
                  className={`filter-pill ${scope === 'all' ? 'active' : ''}`}
                  onClick={() => setScope('all')}
                >
                  Toda a Bíblia
                </button>
                <button
                  className={`filter-pill ${scope === 'AT' ? 'active' : ''}`}
                  onClick={() => setScope('AT')}
                >
                  Antigo Testamento
                </button>
                <button
                  className={`filter-pill ${scope === 'NT' ? 'active' : ''}`}
                  onClick={() => setScope('NT')}
                >
                  Novo Testamento
                </button>
                {currentBook && (
                  <button
                    className={`filter-pill ${scope === 'current' ? 'active' : ''}`}
                    onClick={() => setScope('current')}
                  >
                    {currentBook.name}
                  </button>
                )}
              </div>

              {query.trim().length >= 2 && !loadingIndex && (
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {totalMatches.toLocaleString('pt-BR')} resultado{totalMatches === 1 ? '' : 's'}
                </span>
              )}
            </>
          ) : (
            <div className="pill-group">
              <button
                className={`filter-pill ${strongsScope === 'all' ? 'active' : ''}`}
                onClick={() => setStrongsScope('all')}
              >
                Hebraico + Grego
              </button>
              <button
                className={`filter-pill ${strongsScope === 'he' ? 'active' : ''}`}
                onClick={() => setStrongsScope('he')}
              >
                Hebraico (H1–H8674)
              </button>
              <button
                className={`filter-pill ${strongsScope === 'el' ? 'active' : ''}`}
                onClick={() => setStrongsScope('el')}
              >
                Grego (G1–G5624)
              </button>
            </div>
          )}
        </div>

        <div className="search-results">
          {directStrongMatch && (
            <button
              className="jump-card"
              onClick={() => {
                onOpenStrongCode(directStrongMatch);
                onClose();
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BookOpen size={17} style={{ color: 'var(--accent-strong)' }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--accent)' }}>
                    Abrir verbete Strong
                  </div>
                  <div style={{ fontFamily: "'Newsreader', serif", fontSize: 17, fontWeight: 600 }}>
                    {directStrongMatch}
                    {getPtGloss(directStrongMatch) ? ` — ${getPtGloss(directStrongMatch)}` : ''}
                  </div>
                </div>
              </div>
              <ArrowRight size={17} style={{ color: 'var(--accent-strong)' }} />
            </button>
          )}

          {activeTab === 'verses' ? (
            <>
              {parsedRef && (
                <button
                  className="jump-card"
                  onClick={() => {
                    onNavigate(parsedRef.book.id, parsedRef.chapter, parsedRef.verse);
                    onClose();
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <BookOpen size={17} style={{ color: 'var(--accent-strong)' }} />
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--accent)' }}>
                        Ir diretamente para referência
                      </div>
                      <div style={{ fontFamily: "'Newsreader', serif", fontSize: 17, fontWeight: 600 }}>
                        {parsedRef.book.name} {parsedRef.chapter}
                        {parsedRef.verse ? `:${parsedRef.verse}` : ''}
                        {parsedRef.endVerse ? `-${parsedRef.endVerse}` : ''}
                      </div>
                    </div>
                  </div>
                  <ArrowRight size={17} style={{ color: 'var(--accent-strong)' }} />
                </button>
              )}

              {loadingIndex ? (
                <div className="empty-state">Carregando índice completo de 31.102 versículos...</div>
              ) : query.trim().length < 2 ? (
                <div className="empty-state">
                  <p style={{ margin: '0 0 10px' }}>
                    Pesquise qualquer palavra, referência bíblica ou código Strong.
                  </p>
                  <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
                    {['João 3:16', 'Salmos 23', 'amor', 'pastor', 'H7965', 'G3056'].map(ex => (
                      <button key={ex} className="filter-pill" onClick={() => setQuery(ex)}>
                        {ex}
                      </button>
                    ))}
                  </div>
                </div>
              ) : results.length === 0 && !parsedRef && !directStrongMatch ? (
                <div className="empty-state">Nenhum versículo encontrado para “{query}”.</div>
              ) : (
                <>
                  {results.map(([bIdx, ch, v, text]) => {
                    const book = books[bIdx];
                    return (
                      <button
                        key={`${book.id}-${ch}-${v}`}
                        className="search-result-item"
                        onClick={() => {
                          onNavigate(book.id, ch, v);
                          onClose();
                        }}
                      >
                        <span className="search-result-ref">
                          {book.name} {ch}:{v}
                        </span>
                        <span className="search-result-text">{highlightMatch(text, query)}</span>
                      </button>
                    );
                  })}

                  {totalMatches > results.length && (
                    <div style={{ textAlign: 'center', paddingTop: 10 }}>
                      <button className="btn-ghost" onClick={() => setLimit(l => l + 60)}>
                        Carregar mais ({totalMatches - results.length} restantes)
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          ) : loadingLex ? (
            <div className="empty-state">Carregando Dicionário Strong (Hebraico e Grego)...</div>
          ) : query.trim().length < 2 ? (
            <div className="empty-state">
              <p style={{ margin: '0 0 10px' }}>
                Explore todos os 8.674 verbetes Hebraicos e 5.523 Gregos de Strong.
              </p>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
                {['H430', 'H7965', 'H2617', 'G3056', 'G26', 'G5485', 'logos', 'amor'].map(ex => (
                  <button key={ex} className="filter-pill" onClick={() => setQuery(ex)}>
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          ) : strongsResults.length === 0 ? (
            <div className="empty-state">Nenhum verbete Strong encontrado para “{query}”.</div>
          ) : (
            strongsResults.map(item => (
              <button
                key={item.code}
                className="search-result-item"
                onClick={() => {
                  onOpenStrongCode(item.code);
                  onClose();
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="strong-pill" style={{ fontSize: 11, padding: '2px 7px' }}>
                    {item.code}
                  </span>
                  <strong
                    className={item.lang === 'he' ? 'script-he' : 'script-el'}
                    style={{ fontSize: item.lang === 'he' ? 19 : 16 }}
                  >
                    {item.lemma}
                  </strong>
                  <span style={{ fontSize: 12.5, fontStyle: 'italic', color: 'var(--text-muted)' }}>
                    {item.translit}
                  </span>
                  {item.pt && (
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--accent-strong)' }}>
                      • {item.pt}
                    </span>
                  )}
                </div>
                <span style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                  {item.def.slice(0, 160)}
                  {item.def.length > 160 ? '…' : ''}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
