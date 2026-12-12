/**
 * Text in the order it is read, from glyphs in the order they are drawn.
 *
 * Everything that shapes Indic text — Word, Chrome, LibreOffice, pdf-lib —
 * writes the glyphs in the order they appear on the page, and a reader that
 * maps each glyph back to its letters reports them in that order. Two things
 * come out wrong. A vowel sign drawn in front of its consonant — Hindi ि,
 * Bengali ে, Tamil ெ, Malayalam േ, Sinhala ෙ, Burmese ေ — is read before the
 * consonant; and a reph, an r drawn as a hook over the end of the syllable it
 * begins, is read at the end. "किताब" comes out "िकताब" and "कार्य" comes
 * out "कायर्" — which is what the editor showed, what a search looked for,
 * and what an edit was matched against.
 *
 * This moves those two back. Text with a sure sign of reading order — a
 * pre-posed vowel sign with no consonant after it — and none of drawn order
 * passes through untouched. Where the order is ambiguous — a pre-posed vowel sign between
 * two consonants reads either way — it is taken as drawn, because that is
 * what files hold: `readingOrder("किताब")` gives "कतिाब". So apply it only to
 * text read out of a file, never to text a person typed.
 */

type IndicScript = {
  /** First and last code point of the block. */
  readonly block: readonly [number, number];
  readonly consonants: readonly (readonly [number, number])[];
  readonly virama: number;
  readonly nukta?: number;
  /** Vowel signs drawn in front of the consonant they follow when read. */
  readonly preBase: readonly number[];
  /** Ra, which at the head of a cluster is drawn as a reph. */
  readonly ra?: number;
  /**
   * Where a reph is drawn, as fonts shape it: after the syllable's first
   * consonant (Oriya), after its whole cluster (Bengali), or after its vowel
   * signs too (Devanagari, Gujarati, Kannada).
   */
  readonly reph?: "afterMain" | "afterCluster" | "afterMarks";
  /**
   * The lower halves of a conjunct are drawn after the vowel sign on it:
   * Telugu and Kannada set "స్కా" as స, ా, then ్క below.
   */
  readonly subjoinedAfterSigns?: boolean;
  /**
   * Where the block is not laid out as Devanagari's, as the scripts from
   * India's standard code are: its dependent vowel signs, and every sign
   * that belongs to a syllable (the vowel signs and the like).
   */
  readonly vowelSigns?: readonly (readonly [number, number])[];
  readonly marks?: readonly (readonly [number, number])[];
  /**
   * Vowel signs a virama completes — Sinhala ෙ and ් are ේ, ො and ් are ෝ —
   * after which a virama is part of the vowel, not of a conjunct.
   */
  readonly completedByVirama?: readonly number[];
};

const SCRIPTS: readonly IndicScript[] = [
  {
    // Devanagari: Hindi, Marathi, Nepali, Bhojpuri
    block: [0x0900, 0x097f],
    consonants: [
      [0x0915, 0x0939],
      [0x0958, 0x095f],
      [0x0978, 0x097f],
    ],
    virama: 0x094d,
    nukta: 0x093c,
    preBase: [0x093f, 0x094e],
    ra: 0x0930,
    reph: "afterMarks",
  },
  {
    // Bengali, Assamese
    block: [0x0980, 0x09ff],
    consonants: [
      [0x0995, 0x09b9],
      [0x09dc, 0x09df],
      [0x09f0, 0x09f1],
    ],
    virama: 0x09cd,
    nukta: 0x09bc,
    preBase: [0x09bf, 0x09c7, 0x09c8],
    ra: 0x09b0,
    reph: "afterCluster",
  },
  {
    // Gurmukhi: Punjabi
    block: [0x0a00, 0x0a7f],
    consonants: [
      [0x0a15, 0x0a39],
      [0x0a59, 0x0a5e],
    ],
    virama: 0x0a4d,
    nukta: 0x0a3c,
    preBase: [0x0a3f],
  },
  {
    // Gujarati
    block: [0x0a80, 0x0aff],
    consonants: [[0x0a95, 0x0ab9]],
    virama: 0x0acd,
    nukta: 0x0abc,
    preBase: [0x0abf],
    ra: 0x0ab0,
    reph: "afterMarks",
  },
  {
    // Oriya: Odia
    block: [0x0b00, 0x0b7f],
    consonants: [
      [0x0b15, 0x0b39],
      [0x0b5c, 0x0b5f],
      [0x0b71, 0x0b71],
    ],
    virama: 0x0b4d,
    nukta: 0x0b3c,
    preBase: [0x0b47, 0x0b48],
    ra: 0x0b30,
    reph: "afterMain",
  },
  {
    // Tamil
    block: [0x0b80, 0x0bff],
    consonants: [[0x0b95, 0x0bb9]],
    virama: 0x0bcd,
    preBase: [0x0bc6, 0x0bc7, 0x0bc8],
  },
  {
    // Telugu: every vowel sign is drawn after or above its consonant
    block: [0x0c00, 0x0c7f],
    consonants: [[0x0c15, 0x0c39]],
    virama: 0x0c4d,
    nukta: 0x0c3c,
    preBase: [],
    subjoinedAfterSigns: true,
  },
  {
    // Kannada
    block: [0x0c80, 0x0cff],
    consonants: [
      [0x0c95, 0x0cb9],
      [0x0cde, 0x0cde],
    ],
    virama: 0x0ccd,
    nukta: 0x0cbc,
    preBase: [],
    ra: 0x0cb0,
    reph: "afterMarks",
    subjoinedAfterSigns: true,
  },
  {
    // Malayalam
    block: [0x0d00, 0x0d7f],
    consonants: [[0x0d15, 0x0d3a]],
    virama: 0x0d4d,
    preBase: [0x0d46, 0x0d47, 0x0d48],
  },
  {
    // Sinhala
    block: [0x0d80, 0x0dff],
    consonants: [[0x0d9a, 0x0dc6]],
    virama: 0x0dca,
    preBase: [0x0dd9, 0x0dda, 0x0ddb],
    completedByVirama: [0x0dcf, 0x0dd9],
    vowelSigns: [
      [0x0dcf, 0x0ddf],
      [0x0df2, 0x0df3],
    ],
    marks: [
      [0x0d81, 0x0d83],
      [0x0dcf, 0x0ddf],
      [0x0df2, 0x0df3],
    ],
  },
  {
    // Myanmar: Burmese
    block: [0x1000, 0x109f],
    consonants: [[0x1000, 0x1021]],
    virama: 0x1039,
    preBase: [0x1031],
    vowelSigns: [[0x102b, 0x1035]],
    marks: [
      [0x102b, 0x1038],
      [0x103a, 0x103a],
    ],
  },
  {
    // Khmer
    block: [0x1780, 0x17ff],
    consonants: [[0x1780, 0x17a2]],
    virama: 0x17d2,
    preBase: [0x17c1, 0x17c2, 0x17c3],
    vowelSigns: [[0x17b6, 0x17c5]],
    marks: [
      [0x17b6, 0x17d1],
      [0x17d3, 0x17d3],
      [0x17dd, 0x17dd],
    ],
  },
];

/**
 * The vowels drawn in two parts, one before the consonant and one after:
 * each as its parts, the first being a pre-posed sign.
 */
const SPLIT_VOWELS: Readonly<Record<number, readonly number[]>> = {
  0x09cb: [0x09c7, 0x09be],
  0x09cc: [0x09c7, 0x09d7],
  0x0b4b: [0x0b47, 0x0b3e],
  0x0b4c: [0x0b47, 0x0b57],
  0x0bca: [0x0bc6, 0x0bbe],
  0x0bcb: [0x0bc7, 0x0bbe],
  0x0bcc: [0x0bc6, 0x0bd7],
  0x0d4a: [0x0d46, 0x0d3e],
  0x0d4b: [0x0d47, 0x0d3e],
  0x0d4c: [0x0d46, 0x0d57],
  0x0dda: [0x0dd9, 0x0dca],
  0x0ddc: [0x0dd9, 0x0dcf],
  0x0ddd: [0x0dd9, 0x0dcf, 0x0dca],
  0x0dde: [0x0dd9, 0x0ddf],
  // Khmer's as fontkit and Uniscribe draw them: a copy of េ before the
  // consonant, and the vowel itself after it.
  0x17be: [0x17c1, 0x17be],
  0x17bf: [0x17c1, 0x17bf],
  0x17c0: [0x17c1, 0x17c0],
  0x17c4: [0x17c1, 0x17c4],
  0x17c5: [0x17c1, 0x17c5],
};

/**
 * A Khmer vowel's copy of េ, once it is back after its consonant: read as
 * both, "លោក" would come back as "លេោក". េ is never followed by a vowel.
 */
const KHMER_COPY = /\u17c1(?=[\u17be-\u17c0\u17c4\u17c5])/gu;

/** Khmer's subscript ro, ្រ: drawn to the left of the consonant it is under. */
const COENG = 0x17d2;
const RO = 0x179a;
const KHMER = (): IndicScript => SCRIPTS.find((script) => script.virama === COENG)!;
const isCoengRo = (cps: readonly number[], i: number): boolean =>
  cps[i] === COENG && cps[i + 1] === RO;

/** Any letter of the blocks above. */
const INDIC = /[\u0900-\u0dff\u1000-\u109f\u1780-\u17ff]/u;

const scriptOfCode = (cp: number): IndicScript | undefined =>
  SCRIPTS.find((s) => cp >= s.block[0] && cp <= s.block[1]);

const isConsonant = (s: IndicScript, cp: number | undefined): boolean =>
  cp !== undefined && s.consonants.some(([a, b]) => cp >= a && cp <= b);

/** Myanmar's medial consonants belong to the cluster they follow. */
const isMedial = (cp: number | undefined): boolean =>
  cp !== undefined && cp >= 0x103b && cp <= 0x103e;

/**
 * The end of the consonant cluster starting at `at`: a consonant, its nukta,
 * and any consonants joined to it by a virama (with the joiners some
 * producers keep). `at` itself when no consonant starts there.
 */
function clusterEnd(s: IndicScript, cps: readonly number[], at: number): number {
  if (!isConsonant(s, cps[at])) return at;
  let i = at + 1;
  for (;;) {
    if (s.nukta !== undefined && cps[i] === s.nukta) i++;
    while (isMedial(cps[i])) i++;
    let j = i;
    if (cps[j] !== s.virama) return i;
    j++;
    if (cps[j] === 0x200c || cps[j] === 0x200d) j++;
    if (!isConsonant(s, cps[j])) return i;
    i = j + 1;
  }
}

/**
 * A sign that belongs to the syllable before it: a dependent vowel, a nasal,
 * visarga, nukta — everything in an Indic block's mark range but the virama.
 */
const inRanges = (ranges: readonly (readonly [number, number])[], cp: number): boolean =>
  ranges.some(([from, to]) => cp >= from && cp <= to);

function isSyllableMark(cp: number | undefined): boolean {
  if (cp === undefined) return false;
  const s = scriptOfCode(cp);
  if (!s) return false;
  if (s.marks) return cp !== s.virama && inRanges(s.marks, cp);
  const offset = cp - s.block[0];
  return (
    (offset >= 0x01 && offset <= 0x03) ||
    (offset >= 0x3c && offset <= 0x57 && cp !== s.virama)
  );
}

/** A dependent vowel sign: the matras, and the length marks some scripts add. */
function isVowelSign(s: IndicScript, cp: number | undefined): boolean {
  if (cp === undefined || cp === s.virama) return false;
  if (s.vowelSigns) return inRanges(s.vowelSigns, cp);
  const offset = cp - s.block[0];
  return (offset >= 0x3e && offset <= 0x4c) || (offset >= 0x55 && offset <= 0x57);
}

/** Whether a vowel sign at `i` follows something it could belong to. */
const followsCluster = (s: IndicScript, cps: readonly number[], i: number): boolean =>
  isConsonant(s, cps[i - 1]) ||
  (s.nukta !== undefined && cps[i - 1] === s.nukta) ||
  isMedial(cps[i - 1]);

/**
 * What text shows of the order it is in. A sure sign of drawn order — a
 * pre-posed vowel sign no consonant precedes, a reph no consonant follows, a
 * virama after a vowel sign, none of which reading order ever has — makes it
 * `"drawn"`. Failing that, a sure sign of reading order — a pre-posed vowel
 * sign that ends a word, which in drawn order always has its consonant still
 * to come — makes it `"read"`. Text that shows neither is `null`.
 */
function evidenceOf(cps: readonly number[]): "drawn" | "read" | null {
  let read = false;
  for (let i = 0; i < cps.length; i++) {
    const cp = cps[i] ?? 0;
    const s = scriptOfCode(cp);
    if (!s) continue;
    if (s.preBase.includes(cp)) {
      if (!followsCluster(s, cps, i)) return "drawn";
      if (!isConsonant(s, cps[i + 1])) read = true;
    }
    if (
      isVowelSign(s, cp) &&
      cps[i + 1] === s.virama &&
      !s.completedByVirama?.includes(cp)
    ) {
      return "drawn";
    }
    // A subscript ro under no consonant: drawn before the one it is under.
    if (isCoengRo(cps, i) && !isConsonant(s, cps[i - 1]) && cps[i - 1] !== RO)
      return "drawn";
    if (
      s.ra !== undefined &&
      cp === s.ra &&
      cps[i + 1] === s.virama &&
      !isConsonant(s, cps[i + 2]) &&
      cps[i + 2] !== 0x200d
    ) {
      return "drawn";
    }
  }
  return read ? "read" : null;
}

/**
 * The other way: text in reading order as its glyphs are drawn — each
 * pre-posed vowel sign in front of its consonant cluster, each reph after
 * the syllable it begins. What a file's codes spell for a line, and so what
 * finding that line in a content stream has to look for.
 */
export function drawingOrder(text: string): string {
  if (!INDIC.test(text)) return text;
  // A vowel in two parts is drawn as its parts, one each side.
  const cps = [...text].flatMap((character) => {
    const cp = character.codePointAt(0) ?? 0;
    return SPLIT_VOWELS[cp] ?? [cp];
  });

  // A reph goes where its script draws it. Done first, while the vowel signs
  // are still where they are read.
  for (let i = 0; i + 2 < cps.length; i++) {
    const s = scriptOfCode(cps[i] ?? 0);
    if (!s || s.ra === undefined || cps[i] !== s.ra || cps[i + 1] !== s.virama) continue;
    if (!isConsonant(s, cps[i + 2])) continue;
    // Only at the head of a cluster: not the second half of a conjunct.
    if (i > 0 && cps[i - 1] === s.virama) continue;
    let end: number;
    if (s.reph === "afterMain") {
      end = i + 3;
      if (s.nukta !== undefined && cps[end] === s.nukta) end++;
    } else {
      end = clusterEnd(s, cps, i + 2);
      if (s.reph === "afterMarks") {
        while (end < cps.length && isSyllableMark(cps[end])) end++;
      }
    }
    const reph = cps.splice(i, 2);
    cps.splice(end - 2, 0, ...reph);
    i = end - 1;
  }

  // Where a script draws a conjunct's lower halves after the vowel sign on
  // it, the sign goes in front of them, next to the consonant it sits on.
  for (let i = 0; i < cps.length; i++) {
    const s = scriptOfCode(cps[i] ?? 0);
    if (!s?.subjoinedAfterSigns || !isConsonant(s, cps[i])) continue;
    let base = i + 1;
    if (s.nukta !== undefined && cps[base] === s.nukta) base++;
    const end = clusterEnd(s, cps, i);
    if (end <= base) continue;
    let signs = end;
    while (isVowelSign(s, cps[signs])) signs++;
    if (signs === end) {
      i = end - 1;
      continue;
    }
    const moved = cps.splice(end, signs - end);
    cps.splice(base, 0, ...moved);
    i = signs - 1;
  }

  // A vowel sign read after its cluster is drawn in front of it.
  for (let i = 0; i < cps.length; i++) {
    const s = scriptOfCode(cps[i] ?? 0);
    if (!s || !s.preBase.includes(cps[i] ?? 0) || !followsCluster(s, cps, i)) continue;
    let start = i - 1;
    if (s.nukta !== undefined && cps[start] === s.nukta) start--;
    while (isMedial(cps[start])) start--;
    while (start >= 2 && cps[start - 1] === s.virama && isConsonant(s, cps[start - 2])) {
      start -= 2;
    }
    const [sign] = cps.splice(i, 1);
    cps.splice(start, 0, sign ?? 0);
  }

  // Khmer's subscript ro is drawn in front of its consonant — behind a
  // pre-posed vowel, which the step above has put there already.
  const khmer = KHMER();
  for (let i = 2; i + 1 < cps.length; i++) {
    if (!isCoengRo(cps, i) || !isConsonant(khmer, cps[i - 1])) continue;
    let start = i - 1;
    while (start >= 2 && cps[start - 1] === COENG && isConsonant(khmer, cps[start - 2])) {
      start -= 2;
    }
    cps.splice(start, 0, ...cps.splice(i, 2));
    i += 1;
  }
  return String.fromCodePoint(...cps);
}

/**
 * The reverse of `drawingOrder`: Indic, Myanmar or Khmer text as a PDF draws
 * it — what pdf.js extracts — put back in the order it is read. Text with a
 * sure sign of reading order is left alone, and text with a sure sign of drawn
 * order is reordered. Text that shows neither ("किताब" reads either way) is
 * taken as `assumed`: drawn by default, because that is what files hold, so
 * on its own it would come back "कतिाब". A caller that knows more — a page
 * whose other text shows its order (`orderEvidence`) — passes it. Pass it
 * extracted text only; other scripts pass through untouched.
 */
export function readingOrder(text: string, assumed: "drawn" | "read" = "drawn"): string {
  if (!INDIC.test(text)) return text;
  const cps = [...text].map((character) => character.codePointAt(0) ?? 0);
  const evidence = evidenceOf(cps);
  if (evidence === "read" || (evidence === null && assumed === "read")) {
    return text.replace(KHMER_COPY, "");
  }

  // Khmer's subscript ro, drawn in front of its consonant, goes back after
  // the consonant and any subscripts of its own.
  const khmer = KHMER();
  for (let i = 0; i + 2 < cps.length; i++) {
    if (!isCoengRo(cps, i) || !isConsonant(khmer, cps[i + 2])) continue;
    const end = clusterEnd(khmer, cps, i + 2);
    cps.splice(end - 2, 0, ...cps.splice(i, 2));
    i = end - 1;
  }

  // A conjunct's lower halves drawn after the vowel sign on it go back in
  // front of the sign: a virama never follows a vowel sign when read.
  for (let i = 0; i + 2 < cps.length; i++) {
    const s = scriptOfCode(cps[i] ?? 0);
    if (!s || !isVowelSign(s, cps[i]) || cps[i + 1] !== s.virama) continue;
    if (s.completedByVirama?.includes(cps[i] ?? 0)) continue;
    if (!isConsonant(s, cps[i + 2])) continue;
    let first = i;
    while (first > 0 && isVowelSign(s, cps[first - 1])) first--;
    let end = i + 1;
    while (cps[end] === s.virama && isConsonant(s, cps[end + 1])) end += 2;
    const halves = cps.splice(i + 1, end - i - 1);
    cps.splice(first, 0, ...halves);
    i = first + halves.length;
  }

  // A vowel sign in front of a consonant cluster goes after it.
  for (let i = 0; i < cps.length; i++) {
    const s = scriptOfCode(cps[i] ?? 0);
    if (!s || !s.preBase.includes(cps[i] ?? 0)) continue;
    const end = clusterEnd(s, cps, i + 1);
    if (end === i + 1) continue;
    const [sign] = cps.splice(i, 1);
    cps.splice(end - 1, 0, sign ?? 0);
    i = end - 1;
  }

  // A reph after its syllable goes back to the start of it.
  for (let i = 0; i + 1 < cps.length; i++) {
    const s = scriptOfCode(cps[i] ?? 0);
    if (!s || s.ra === undefined || cps[i] !== s.ra || cps[i + 1] !== s.virama) continue;
    if (isConsonant(s, cps[i + 2]) || cps[i + 2] === 0x200d) continue;
    let start = i;
    while (start > 0 && isSyllableMark(cps[start - 1])) start--;
    if (!isConsonant(s, cps[start - 1])) continue;
    start--;
    while (start >= 2 && cps[start - 1] === s.virama && isConsonant(s, cps[start - 2])) {
      start -= 2;
    }
    const reph = cps.splice(i, 2);
    cps.splice(start, 0, ...reph);
    i += 1;
  }
  return String.fromCodePoint(...cps).replace(KHMER_COPY, "");
}

/**
 * What a piece of extracted text shows of the order it is in: `"drawn"`,
 * `"read"`, or `null` when it shows neither or holds no Indic, Myanmar or
 * Khmer text. A reader weighs it over a whole page before calling
 * `readingOrder`, so a word that reads either way follows its page.
 */
export function orderEvidence(text: string): "drawn" | "read" | null {
  if (!INDIC.test(text)) return null;
  return evidenceOf([...text].map((character) => character.codePointAt(0) ?? 0));
}
