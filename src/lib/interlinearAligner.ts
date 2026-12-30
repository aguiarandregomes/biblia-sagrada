import type { OriginalLang, OriginalWordToken, StrongsDictionary, VerseData } from '../types/bible';
import { getVersePlainText, normalizeText } from './bibleApi';
import { getPtGloss } from './ptGlosses';

export interface AlignedPhrase {
  id: string;
  text: string; // exact Portuguese phrase substring (including trailing space if any, split cleanly)
  leadingSpace: string;
  displayText: string; // trimmed phrase text to underline
  trailingPunct: string; // punctuation outside underline for crisp visual polish
  trailingSpace: string;
  tokenIndex: number; // index into originalTokens (-1 if unaligned)
  token: OriginalWordToken | null;
}

const PT_LEADING_FUNC_WORDS = new Set([
  'e', 'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas',
  'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas',
  'a', 'ao', 'à', 'aos', 'às',
  'por', 'pelo', 'pela', 'pelos', 'pelas',
  'para', 'com',
  'que', 'se', 'mas', 'porem', 'porém', 'pois', 'porque', 'nem', 'ou',
  'meu', 'minha', 'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas',
  'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas',
  'vosso', 'vossa', 'vossos', 'vossas',
  'este', 'esta', 'estes', 'estas', 'esse', 'essa', 'aquele', 'aquela', 'aqueles', 'aquelas',
  'todo', 'toda', 'todos', 'todas',
  'lhe', 'lhes', 'me', 'te', 'nos', 'vos',
  'não', 'nao',
]);

// Words that are strong enough to stand on their own when followed by punctuation or another function word
const PT_STANDALONE_OK = new Set([
  'não', 'nao', 'eu', 'tu', 'ele', 'ela', 'nós', 'nos', 'vós', 'vos', 'eles', 'elas',
  'eis', 'mas', 'pois', 'porque', 'então', 'entao', 'assim', 'agora', 'também', 'tambem',
  'onde', 'quem', 'qual', 'como', 'quando', 'aqui', 'ali', 'lá', 'la', 'já', 'ja',
]);

interface RawPhrase {
  leadingSpace: string;
  coreText: string;
  trailingPunct: string;
  trailingSpace: string;
  wordsNorm: string[];
  headWordNorm: string;
  hasCapital: boolean;
}

function segmentPortuguesePhrases(plainText: string, lang: OriginalLang): RawPhrase[] {
  // Split into whitespace-separated tokens preserving punctuation
  const rawTokens = plainText.match(/\S+/g) || [];
  const phrases: RawPhrase[] = [];

  let i = 0;
  while (i < rawTokens.length) {
    const group: string[] = [];
    // Attach up to 2 leading function words to the following content word (just like Hebrew prefixes or PT articles)
    while (i < rawTokens.length && group.length < 2) {
      const tok = rawTokens[i];
      const hasHardPunct = /[.,;:!?»”")]$/.test(tok);
      const cleanWord = normalizeText(tok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));

      const isFunc = PT_LEADING_FUNC_WORDS.has(cleanWord);
      const nextTok = rawTokens[i + 1];

      // In Greek, keep standalone conjunctions like "E" / "mas" / "não" separate if we want, OR attach articles/prepositions to nouns
      const shouldAttach =
        isFunc &&
        !hasHardPunct &&
        !!nextTok &&
        (lang === 'he' || !['e', 'mas', 'porque', 'pois', 'não', 'nao'].includes(cleanWord));

      group.push(tok);
      i++;

      if (!shouldAttach) {
        break;
      }
      // If we attached a function word, check if next is also a non-standalone function word (e.g. "e a terra", "em o meio")
      const nextClean = normalizeText(nextTok.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
      if (!PT_LEADING_FUNC_WORDS.has(nextClean) || PT_STANDALONE_OK.has(nextClean)) {
        // Consume the content word and close phrase
        group.push(rawTokens[i]);
        i++;
        break;
      }
    }

    const joined = group.join(' ');
    const punctMatch = joined.match(/^(.*?)([.,;:!?»”")\]…]*)$/);
    const coreText = punctMatch ? punctMatch[1] : joined;
    const trailingPunct = punctMatch ? punctMatch[2] : '';

    const wordsNorm = group
      .map(t => normalizeText(t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')))
      .filter(Boolean);

    // Head word is typically the last word of the phrase (e.g., "princípio" in "No princípio")
    const headWordNorm = wordsNorm[wordsNorm.length - 1] || '';
    const lastOrig = group[group.length - 1] || '';
    const hasCapital = /^\p{Lu}/u.test(lastOrig.replace(/^[^\p{L}]+/u, ''));

    phrases.push({
      leadingSpace: phrases.length === 0 ? '' : ' ',
      coreText,
      trailingPunct,
      trailingSpace: '',
      wordsNorm,
      headWordNorm,
      hasCapital,
    });
  }

  return phrases;
}

// Simple Portuguese stemmer for matching inflected verbs/nouns against PT-BR glosses
function stemPt(w: string): string {
  if (w.length <= 3) return w;
  return w
    .replace(/(aram|eram|iram|ando|endo|indo|mente|acoes|icoes|oes)$/i, '')
    .replace(/(ava|iam|eis|mos|ram|ria|ado|ido|ada|ida|ais|eis|ois)$/i, '')
    .replace(/(ou|eu|iu|ar|er|ir|as|es|os|is|am|em|om)$/i, '');
}

function isLikelyPtVerb(w: string): boolean {
  if (w.length < 4) return false;
  return /(ou|eu|iu|ava|iam|aram|eram|iram|ando|endo|indo|ar|er|ir|mos|rá|rão|ria|sse|ste)$/.test(w);
}

function phoneticNorm(s: string): string {
  return normalizeText(s)
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/ch|kh/g, 'c')
    .replace(/sh/g, 's')
    .replace(/y/g, 'i')
    .replace(/w/g, 'v')
    .replace(/h/g, '')
    .replace(/(.)\1+/g, '$1');
}

function glossWordsForStrong(strong: string): string[] {
  const g = getPtGloss(strong);
  if (!g) return [];
  return normalizeText(g)
    .replace(/\([^)]*\)/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter(w => w.length >= 2);
}

function scorePair(
  phrase: RawPhrase,
  pIdx: number,
  pTotal: number,
  token: OriginalWordToken,
  tIdx: number,
  tTotal: number,
  lang: OriginalLang,
  lexicon: StrongsDictionary | null
): number {
  const strong = token[1];
  const morph = token[2] || '';
  const head = phrase.headWordNorm;
  const headStem = stemPt(head);

  let score = 0;

  // 1. Direct Strong's PT-BR gloss match (highest confidence!)
  if (strong) {
    const gWords = glossWordsForStrong(strong);
    if (gWords.length > 0) {
      let bestGlossHit = 0;
      for (const gw of gWords) {
        if (head === gw) {
          bestGlossHit = Math.max(bestGlossHit, 130);
        } else if (phrase.wordsNorm.includes(gw) && gw.length >= 3) {
          bestGlossHit = Math.max(bestGlossHit, 115);
        } else if (headStem.length >= 3 && stemPt(gw) === headStem) {
          bestGlossHit = Math.max(bestGlossHit, 105);
        } else if (head.length >= 4 && gw.length >= 4 && (gw.startsWith(headStem) || head.startsWith(stemPt(gw)))) {
          bestGlossHit = Math.max(bestGlossHit, 80);
        }
      }
      score += bestGlossHit;
    }

    // Special exact high-frequency anchors
    if ((head === 'senhor' || phrase.wordsNorm.includes('senhor')) && (strong === 'H3068' || strong === 'H3069' || strong === 'H136' || strong === 'G2962')) {
      score += 140;
    }
    if ((head === 'deus' || head === 'deuses') && (strong === 'H430' || strong === 'H410' || strong === 'H433' || strong === 'G2316')) {
      score += 140;
    }
    if ((head === 'nao' || phrase.wordsNorm.includes('nao')) && (strong === 'H3808' || strong === 'H408' || strong === 'H369' || strong === 'G3756' || strong === 'G3361' || strong === 'G3761')) {
      score += 110;
    }
    if ((head === 'palavra' || head === 'verbo') && (strong === 'G3056' || strong === 'H1697')) {
      score += 140;
    }
    if ((head === 'principio' || head === 'inicio') && (strong === 'H7225' || strong === 'G746')) {
      score += 140;
    }
    if ((head === 'disse' || head === 'falou' || head === 'dizendo') && (strong === 'H559' || strong === 'H1696' || strong === 'G3004' || strong === 'G2980')) {
      score += 120;
    }
    if ((head === 'era' || head === 'estava' || head === 'foi' || head === 'haja' || head === 'houve' || head === 'e') && (strong === 'H1961' || strong === 'G1510' || strong === 'G1096')) {
      score += 95;
    }
  }

  // 2. Proper-name / cognate transliteration match using loaded Strong's lexicon
  if (lexicon && strong && lexicon[strong]?.x && head.length >= 3) {
    const pHead = phoneticNorm(head);
    const pXlit = phoneticNorm(lexicon[strong].x);
    if (pHead.length >= 3 && pXlit.length >= 3) {
      if (pHead === pXlit) {
        score += 115;
      } else if (pHead.slice(0, 4) === pXlit.slice(0, 4) && pHead.length >= 4) {
        score += 85;
      }
    }
  }

  // 3. Part-of-speech compatibility
  const isOrigVerb = lang === 'he' ? /\/?V/.test(morph) : morph.startsWith('V-');
  const isOrigProper = lang === 'he' ? /\/?Np/.test(morph) : false;
  if (isOrigVerb && isLikelyPtVerb(head)) score += 26;
  if (isOrigProper && phrase.hasCapital && pIdx > 0) score += 32;

  // 4. Relative position alignment bonus (monotonic reading order)
  const pRatio = pTotal > 1 ? pIdx / (pTotal - 1) : 0;
  const tRatio = tTotal > 1 ? tIdx / (tTotal - 1) : 0;
  const dist = Math.abs(pRatio - tRatio);
  score += Math.max(0, 28 * (1 - dist * 1.4));

  return score;
}

export function alignVerseInterlinear(
  verse: VerseData,
  originalTokens: OriginalWordToken[],
  lang: OriginalLang,
  lexicon: StrongsDictionary | null
): AlignedPhrase[] {
  const plainText = getVersePlainText(verse);
  const phrases = segmentPortuguesePhrases(plainText, lang);

  if (!originalTokens || originalTokens.length === 0) {
    return phrases.map((p, idx) => ({
      id: `p-${verse.n}-${idx}`,
      text: `${p.leadingSpace}${p.coreText}${p.trailingPunct}`,
      leadingSpace: p.leadingSpace,
      displayText: p.coreText,
      trailingPunct: p.trailingPunct,
      trailingSpace: p.trailingSpace,
      tokenIndex: -1,
      token: null,
    }));
  }

  // Filter candidate original tokens:
  // - In Hebrew, deprioritize pure direct-object marker H853 ("et") which has no Portuguese word equivalent
  // - In Greek, deprioritize standalone definite article G3588 ("ho") when aligning content phrases
  const candidateIndices: number[] = [];
  for (let t = 0; t < originalTokens.length; t++) {
    const tok = originalTokens[t];
    const strong = tok[1];
    if (lang === 'he' && strong === 'H853') continue;
    if (lang === 'el' && strong === 'G3588') continue;
    candidateIndices.push(t);
  }
  const activeCandidates =
    candidateIndices.length > 0 ? candidateIndices : originalTokens.map((_, idx) => idx);

  // Build scored pairs and perform greedy 1-to-1 matching by highest score first
  const pairs: { pIdx: number; candPos: number; origIdx: number; score: number }[] = [];
  for (let pIdx = 0; pIdx < phrases.length; pIdx++) {
    for (let c = 0; c < activeCandidates.length; c++) {
      const origIdx = activeCandidates[c];
      const sc = scorePair(
        phrases[pIdx],
        pIdx,
        phrases.length,
        originalTokens[origIdx],
        c,
        activeCandidates.length,
        lang,
        lexicon
      );
      pairs.push({ pIdx, candPos: c, origIdx, score: sc });
    }
  }

  pairs.sort((a, b) => b.score - a.score);

  const assignedOrig = new Int32Array(phrases.length).fill(-1);
  const usedOrig = new Set<number>();

  for (const pair of pairs) {
    if (assignedOrig[pair.pIdx] !== -1) continue;
    if (usedOrig.has(pair.origIdx)) continue;
    assignedOrig[pair.pIdx] = pair.origIdx;
    usedOrig.add(pair.origIdx);
  }

  // For any remaining unaligned Portuguese phrases (when PT has more phrases than Hebrew/Greek content words),
  // link to the closest positional candidate so every phrase remains clickable and useful
  for (let pIdx = 0; pIdx < phrases.length; pIdx++) {
    if (assignedOrig[pIdx] === -1 && activeCandidates.length > 0) {
      const approxPos = Math.min(
        activeCandidates.length - 1,
        Math.round((pIdx / Math.max(1, phrases.length - 1)) * (activeCandidates.length - 1))
      );
      assignedOrig[pIdx] = activeCandidates[approxPos];
    }
  }

  return phrases.map((p, idx) => {
    const origIdx = assignedOrig[idx];
    return {
      id: `p-${verse.n}-${idx}`,
      text: `${p.leadingSpace}${p.coreText}${p.trailingPunct}`,
      leadingSpace: p.leadingSpace,
      displayText: p.coreText,
      trailingPunct: p.trailingPunct,
      trailingSpace: p.trailingSpace,
      tokenIndex: origIdx,
      token: origIdx >= 0 ? originalTokens[origIdx] : null,
    };
  });
}
