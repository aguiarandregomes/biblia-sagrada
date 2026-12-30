export interface DecodedMorphPart {
  role: string;
  details: string[];
  raw: string;
}

export interface DecodedMorphology {
  languageLabel: string;
  summary: string;
  parts: DecodedMorphPart[];
  raw: string;
}

// =========================================================================
// HEBREW / ARAMAIC (OSHB / MorphHB) DECODER IN PT-BR
// =========================================================================
const HEB_STEMS: Record<string, string> = {
  q: 'Qal',
  N: 'Nifal',
  p: 'Piel',
  P: 'Pual',
  h: 'Hifil',
  H: 'Hofal',
  t: 'Hitpael',
  o: 'Polel',
  O: 'Polal',
  r: 'Hitpolel',
  m: 'Poel',
  M: 'Poal',
  k: 'Palel',
  K: 'Pulal',
  Q: 'Qal passivo',
  l: 'Pilpel',
  L: 'Polpal',
  f: 'Hitpalpel',
  D: 'Nifal (variante)',
  j: 'Pealal',
  i: 'Pilel',
  u: 'Hotpaal',
  c: 'Tifil',
  v: 'Hishtafel',
  w: 'Nitpael',
  y: 'Tifal',
  z: 'Hitpoel',
};

const ARA_STEMS: Record<string, string> = {
  q: 'Peal',
  Q: 'Peil',
  u: 'Hitpeel',
  p: 'Pael',
  P: 'Hitpaal',
  M: 'Poal',
  a: 'Afel',
  h: 'Hafel',
  s: 'Shafel',
  e: 'Shafel (passivo)',
  H: 'Hofal',
  i: 'Itpeel',
  t: 'Itpaal',
  v: 'Ishtafel',
  w: 'Ittafal',
  o: 'Polel',
  z: 'Itpolel',
  r: 'Hitpolel',
  f: 'Hitpalpel',
  b: 'Pael (variante)',
  c: 'Tifil',
  m: 'Poel',
  l: 'Palpel',
  L: 'Polpal',
  O: 'Polal',
  G: 'Itpoal',
};

const HEB_CONJUGATION: Record<string, string> = {
  p: 'Perfeito (Qatal)',
  q: 'Perfeito sequencial (Weqatal)',
  i: 'Imperfeito (Yiqtol)',
  w: 'Imperfeito sequencial (Wayyiqtol)',
  h: 'Coortativo',
  j: 'Jussivo',
  v: 'Imperativo',
  r: 'Particípio ativo',
  s: 'Particípio passivo',
  a: 'Infinitivo absoluto',
  c: 'Infinitivo construto',
};

const HEB_PERSON: Record<string, string> = {
  '1': '1ª pessoa',
  '2': '2ª pessoa',
  '3': '3ª pessoa',
};

const HEB_GENDER: Record<string, string> = {
  m: 'masculino',
  f: 'feminino',
  b: 'ambos os gêneros',
  c: 'comum',
};

const HEB_NUMBER: Record<string, string> = {
  s: 'singular',
  p: 'plural',
  d: 'dual',
};

const HEB_STATE: Record<string, string> = {
  a: 'estado absoluto',
  c: 'estado construto',
  d: 'determinado',
};

const HEB_PARTICLE: Record<string, string> = {
  a: 'afirmação',
  d: 'artigo definido',
  e: 'exortação',
  i: 'interrogativa',
  j: 'interjeição',
  m: 'demonstrativa',
  n: 'negação',
  o: 'marcador de objeto direto (et)',
  r: 'relativa',
};

const HEB_NOUN_TYPE: Record<string, string> = {
  c: 'comum',
  g: 'gentílico',
  p: 'próprio',
};

const HEB_ADJ_TYPE: Record<string, string> = {
  a: 'adjetivo',
  c: 'numeral cardinal',
  g: 'gentílico',
  o: 'numeral ordinal',
};

const HEB_PRON_TYPE: Record<string, string> = {
  d: 'demonstrativo',
  f: 'indefinido',
  i: 'interrogativo',
  p: 'pessoal',
  r: 'relativo',
};

const HEB_SUFFIX_TYPE: Record<string, string> = {
  d: 'he direcional',
  h: 'he paragógico',
  n: 'nun paragógico',
  p: 'sufixo pronominal',
};

function decodeSingleHebrewPart(code: string, isAramaic: boolean): DecodedMorphPart {
  if (!code) return { role: 'Elemento', details: [], raw: code };
  const pos = code[0];
  const rest = code.slice(1);
  const details: string[] = [];

  switch (pos) {
    case 'C':
      return { role: 'Conjunção', details: ['conjunção (“e” / conectivo)'], raw: code };
    case 'R':
      return {
        role: 'Preposição',
        details: rest === 'd' ? ['preposição + artigo definido'] : ['preposição'],
        raw: code,
      };
    case 'D':
      return { role: 'Advérbio', details: [], raw: code };
    case 'T': {
      const pType = HEB_PARTICLE[rest[0]];
      return {
        role: rest[0] === 'd' ? 'Artigo definido' : 'Partícula',
        details: pType && rest[0] !== 'd' ? [pType] : [],
        raw: code,
      };
    }
    case 'N': {
      if (HEB_NOUN_TYPE[rest[0]]) details.push(HEB_NOUN_TYPE[rest[0]]);
      if (HEB_GENDER[rest[1]]) details.push(HEB_GENDER[rest[1]]);
      if (HEB_NUMBER[rest[2]]) details.push(HEB_NUMBER[rest[2]]);
      if (HEB_STATE[rest[3]]) details.push(HEB_STATE[rest[3]]);
      return { role: 'Substantivo', details, raw: code };
    }
    case 'A': {
      if (rest[0] && rest[0] !== 'a' && HEB_ADJ_TYPE[rest[0]]) details.push(HEB_ADJ_TYPE[rest[0]]);
      if (HEB_GENDER[rest[1]]) details.push(HEB_GENDER[rest[1]]);
      if (HEB_NUMBER[rest[2]]) details.push(HEB_NUMBER[rest[2]]);
      if (HEB_STATE[rest[3]]) details.push(HEB_STATE[rest[3]]);
      return { role: 'Adjetivo', details, raw: code };
    }
    case 'P': {
      if (HEB_PRON_TYPE[rest[0]]) details.push(HEB_PRON_TYPE[rest[0]]);
      if (HEB_PERSON[rest[1]]) details.push(HEB_PERSON[rest[1]]);
      if (HEB_GENDER[rest[2]]) details.push(HEB_GENDER[rest[2]]);
      if (HEB_NUMBER[rest[3]]) details.push(HEB_NUMBER[rest[3]]);
      return { role: 'Pronome', details, raw: code };
    }
    case 'V': {
      const stems = isAramaic ? ARA_STEMS : HEB_STEMS;
      if (stems[rest[0]]) details.push(`tronco ${stems[rest[0]]}`);
      const conj = rest[1];
      if (HEB_CONJUGATION[conj]) details.push(HEB_CONJUGATION[conj]);
      if (conj === 'r' || conj === 's') {
        // Participle: gender, number, state
        if (HEB_GENDER[rest[2]]) details.push(HEB_GENDER[rest[2]]);
        if (HEB_NUMBER[rest[3]]) details.push(HEB_NUMBER[rest[3]]);
        if (HEB_STATE[rest[4]]) details.push(HEB_STATE[rest[4]]);
      } else if (conj !== 'a' && conj !== 'c') {
        // Finite verb: person, gender, number
        if (HEB_PERSON[rest[2]]) details.push(HEB_PERSON[rest[2]]);
        if (HEB_GENDER[rest[3]]) details.push(HEB_GENDER[rest[3]]);
        if (HEB_NUMBER[rest[4]]) details.push(HEB_NUMBER[rest[4]]);
      }
      return { role: 'Verbo', details, raw: code };
    }
    case 'S': {
      const sType = HEB_SUFFIX_TYPE[rest[0]] || 'sufixo';
      if (rest[0] === 'p') {
        if (HEB_PERSON[rest[1]]) details.push(HEB_PERSON[rest[1]]);
        if (HEB_GENDER[rest[2]]) details.push(HEB_GENDER[rest[2]]);
        if (HEB_NUMBER[rest[3]]) details.push(HEB_NUMBER[rest[3]]);
      }
      return { role: sType.charAt(0).toUpperCase() + sType.slice(1), details, raw: code };
    }
    default:
      return { role: `Forma (${code})`, details: [], raw: code };
  }
}

export function decodeHebrewMorph(morphCode: string): DecodedMorphology {
  if (!morphCode) {
    return { languageLabel: 'Hebraico Bíblico', summary: 'Sem análise morfológica', parts: [], raw: '' };
  }
  const isAramaic = morphCode.startsWith('A');
  const stripped = morphCode.startsWith('H') || morphCode.startsWith('A') ? morphCode.slice(1) : morphCode;
  const rawParts = stripped.split('/').filter(Boolean);
  const parts = rawParts.map(p => decodeSingleHebrewPart(p, isAramaic));
  const summary = parts
    .map(p => (p.details.length ? `${p.role} (${p.details.join(', ')})` : p.role))
    .join(' + ');

  return {
    languageLabel: isAramaic ? 'Aramaico Bíblico' : 'Hebraico Bíblico',
    summary,
    parts,
    raw: morphCode,
  };
}

// =========================================================================
// GREEK KOINE (MorphGNT / SBLGNT) DECODER IN PT-BR
// =========================================================================
const GRK_POS: Record<string, string> = {
  'A-': 'Adjetivo',
  'C-': 'Conjunção',
  'D-': 'Advérbio',
  'I-': 'Interjeição',
  'N-': 'Substantivo',
  'P-': 'Preposição',
  RA: 'Artigo definido',
  RD: 'Pronome demonstrativo',
  RI: 'Pronome interrogativo / indefinido',
  RP: 'Pronome pessoal',
  RR: 'Pronome relativo',
  'V-': 'Verbo',
  'X-': 'Partícula',
};

const GRK_PERSON: Record<string, string> = {
  '1': '1ª pessoa',
  '2': '2ª pessoa',
  '3': '3ª pessoa',
};

const GRK_TENSE: Record<string, string> = {
  P: 'Presente',
  I: 'Imperfeito',
  F: 'Futuro',
  A: 'Aoristo',
  X: 'Perfeito',
  Y: 'Mais-que-perfeito',
};

const GRK_VOICE: Record<string, string> = {
  A: 'voz ativa',
  M: 'voz média',
  P: 'voz passiva',
};

const GRK_MOOD: Record<string, string> = {
  I: 'indicativo',
  D: 'imperativo',
  S: 'subjuntivo',
  O: 'optativo',
  N: 'infinitivo',
  P: 'particípio',
};

const GRK_CASE: Record<string, string> = {
  N: 'nominativo',
  G: 'genitivo',
  D: 'dativo',
  A: 'acusativo',
  V: 'vocativo',
};

const GRK_NUMBER: Record<string, string> = {
  S: 'singular',
  P: 'plural',
};

const GRK_GENDER: Record<string, string> = {
  M: 'masculino',
  F: 'feminino',
  N: 'neutro',
};

const GRK_DEGREE: Record<string, string> = {
  C: 'comparativo',
  S: 'superlativo',
};

export function decodeGreekMorph(morphCode: string): DecodedMorphology {
  if (!morphCode) {
    return { languageLabel: 'Grego Koiné', summary: 'Sem análise morfológica', parts: [], raw: '' };
  }
  const [posCode = '', parse = '--------'] = morphCode.trim().split(/\s+/);
  const role = GRK_POS[posCode] || posCode;
  const details: string[] = [];

  if (GRK_TENSE[parse[1]]) details.push(GRK_TENSE[parse[1]]);
  if (GRK_VOICE[parse[2]]) details.push(GRK_VOICE[parse[2]]);
  if (GRK_MOOD[parse[3]]) details.push(GRK_MOOD[parse[3]]);
  if (GRK_PERSON[parse[0]]) details.push(GRK_PERSON[parse[0]]);
  if (GRK_CASE[parse[4]]) details.push(GRK_CASE[parse[4]]);
  if (GRK_NUMBER[parse[5]]) details.push(GRK_NUMBER[parse[5]]);
  if (GRK_GENDER[parse[6]]) details.push(GRK_GENDER[parse[6]]);
  if (GRK_DEGREE[parse[7]]) details.push(GRK_DEGREE[parse[7]]);

  const part: DecodedMorphPart = { role, details, raw: morphCode };
  return {
    languageLabel: 'Grego Koiné (SBLGNT)',
    summary: details.length ? `${role} • ${details.join(', ')}` : role,
    parts: [part],
    raw: morphCode,
  };
}

export function decodeMorphology(lang: 'he' | 'el', morphCode: string): DecodedMorphology {
  return lang === 'he' ? decodeHebrewMorph(morphCode) : decodeGreekMorph(morphCode);
}

const HEB_PREFIX_GLOSS: Record<string, string> = {
  b: 'prefixo בְּ (em, no, com)',
  c: 'conjunção וְ (e)',
  d: 'artigo הַ (o, a, os, as)',
  k: 'prefixo כְּ (como)',
  l: 'prefixo לְ (para, a, ao)',
  m: 'prefixo מִ (de, desde)',
  s: 'partícula שֶׁ (que)',
};

// Natural-language PT-BR description matching the "COMO ESTA FORMA É CONSTRUÍDA" card
export function describeConstructionPt(
  lang: 'he' | 'el',
  morphCode: string,
  rawLemma: string
): { sentence: string; dictionaryPos: string } {
  const decoded = decodeMorphology(lang, morphCode);
  if (decoded.parts.length === 0) {
    return { sentence: 'Forma lexical original', dictionaryPos: '' };
  }

  if (lang === 'el') {
    const p = decoded.parts[0];
    const sentence = p.details.length ? `${p.role} ${p.details.join(', ')}` : p.role;
    const dictPos = p.role.toLowerCase();
    return { sentence, dictionaryPos: dictPos };
  }

  // Hebrew / Aramaic: highlight main content morpheme first, then prefixes & suffixes cleanly
  const mainPart =
    decoded.parts.find(p =>
      ['Verbo', 'Substantivo', 'Adjetivo', 'Pronome', 'Advérbio'].includes(p.role)
    ) || decoded.parts[decoded.parts.length - 1];

  const mainLabel = mainPart.details.length
    ? `${mainPart.role} ${mainPart.details.join(' ')}`
    : mainPart.role;

  const extras: string[] = [];
  if (rawLemma && rawLemma.includes('/')) {
    const lemmaParts = rawLemma.split('/');
    for (let i = 0; i < lemmaParts.length - 1; i++) {
      const pCode = lemmaParts[i].trim();
      if (HEB_PREFIX_GLOSS[pCode]) {
        extras.push(HEB_PREFIX_GLOSS[pCode]);
      }
    }
  }

  for (const p of decoded.parts) {
    if (p === mainPart) continue;
    if (p.role.toLowerCase().includes('sufixo')) {
      extras.push(
        p.details.length ? `${p.role.toLowerCase()} (${p.details.join(' ')})` : p.role.toLowerCase()
      );
    }
  }

  const sentence = extras.length > 0 ? `${mainLabel} • ${extras.join(' • ')}` : mainLabel;
  const genderChip = mainPart.details.find(d => d === 'masculino' || d === 'feminino');
  const dictionaryPos = [mainPart.role.toLowerCase(), genderChip].filter(Boolean).join(' ');

  return { sentence, dictionaryPos };
}
