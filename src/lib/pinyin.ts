// Pinyin utilities: tone marks <-> tone numbers, syllable segmentation, answer comparison.

const MARKS: Record<string, [string, number]> = {};
const TONE_TABLE: Record<string, string[]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};
for (const [base, arr] of Object.entries(TONE_TABLE)) arr.forEach((ch, i) => (MARKS[ch] = [base, i + 1]));
for (const [base, arr] of Object.entries(TONE_TABLE)) arr.forEach((ch, i) => (MARKS[ch.toUpperCase()] = [base.toUpperCase(), i + 1]));

/** Remove tone marks (keeps ü). */
export function stripTones(s: string): string {
  return Array.from(s)
    .map((c) => (MARKS[c] ? MARKS[c][0] : c))
    .join('');
}

/** Plain ascii form for search: no tones, ü -> u, lowercase, no spaces/apostrophes. */
export function searchKey(s: string): string {
  return stripTones(s.normalize('NFC')).toLowerCase().replace(/ü|v/g, 'u').replace(/[\s'’\-·]/g, '');
}

// ---- syllable inventory -------------------------------------------------
const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
const FINALS = [
  'a', 'o', 'e', 'i', 'u', 'ü', 'ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe', 'ue', 'er', 'an', 'en', 'in', 'un', 'ün',
  'ang', 'eng', 'ing', 'ong', 'ia', 'iao', 'ian', 'iang', 'iong', 'ua', 'uo', 'uai', 'uan', 'üan', 'uang', 'ueng',
];
const ZERO = ['a', 'o', 'e', 'ai', 'ei', 'ao', 'ou', 'an', 'en', 'ang', 'eng', 'er'];
const SYLLABLES = new Set<string>([...ZERO, 'm', 'n', 'ng', 'hm', 'hng']);
for (const i of INITIALS) for (const f of FINALS) SYLLABLES.add(i + f);

const isVowelStart = (s: string) => /^[aeiouü]/.test(s);

/**
 * Split a pinyin word (tone marks allowed) into syllables. Returns null if it can't be parsed.
 * Inside a written word a syllable can't begin with a vowel (that needs an apostrophe), which
 * resolves ambiguity like "fangan" -> fan|gan and "kěnéng" -> kě|néng.
 */
export function segment(word: string): string[] | null {
  const chunks = word.trim().split(/[\s'’\-]+/).filter(Boolean);
  const out: string[] = [];
  for (const chunk of chunks) {
    const base = stripTones(chunk).toLowerCase().replace(/v/g, 'ü');
    const memo = new Map<number, number[] | null>();
    const parse = (i: number): number[] | null => {
      if (i === base.length) return [];
      if (memo.has(i)) return memo.get(i)!;
      let res: number[] | null = null;
      for (let L = Math.min(6, base.length - i); L >= 1 && !res; L--) {
        let cand = base.slice(i, i + L);
        let ok = SYLLABLES.has(cand);
        // erhua: allow a trailing r on a syllable (nǎr, yìdiǎnr)
        if (!ok && cand.endsWith('r') && cand.length > 1 && SYLLABLES.has(cand.slice(0, -1))) ok = true;
        if (!ok) continue;
        if (i > 0 && isVowelStart(cand)) continue;
        const rest = parse(i + L);
        if (rest) res = [L, ...rest];
      }
      memo.set(i, res);
      return res;
    };
    const lens = parse(0);
    if (!lens) {
      // punctuation or something odd: keep as-is
      if (/^[\p{L}]+$/u.test(chunk)) return null;
      out.push(chunk);
      continue;
    }
    const chars = Array.from(chunk);
    let p = 0;
    for (const L of lens) {
      out.push(chars.slice(p, p + L).join(''));
      p += L;
    }
  }
  return out;
}

/** Tone (1-4, 5 = neutral) of a single syllable with tone marks. */
export function syllableTone(syl: string): number {
  for (const c of syl) if (MARKS[c]) return MARKS[c][1];
  return 5;
}

/** Tone sequence of a word, or [] if unparseable. */
export function tonesOf(pinyin: string): number[] {
  const segs = segment(pinyin.replace(/[.,!?。，！？、]/g, ' '));
  return segs ? segs.map(syllableTone) : [];
}

/** Place a tone mark on a toneless syllable according to the standard rules. */
export function markSyllable(syl: string, tone: number): string {
  let s = syl.replace(/v/g, 'ü').replace(/V/g, 'Ü');
  if (tone < 1 || tone > 4) return s;
  const lower = s.toLowerCase();
  let idx = -1;
  if (lower.includes('a')) idx = lower.indexOf('a');
  else if (lower.includes('e')) idx = lower.indexOf('e');
  else if (lower.includes('ou')) idx = lower.indexOf('o');
  else {
    for (let i = lower.length - 1; i >= 0; i--) {
      if ('aeiouü'.includes(lower[i])) {
        idx = i;
        break;
      }
    }
  }
  if (idx < 0) return s;
  const ch = s[idx];
  const table = TONE_TABLE[ch.toLowerCase()];
  if (!table) return s;
  const marked = table[tone - 1];
  return s.slice(0, idx) + (ch === ch.toUpperCase() ? marked.toUpperCase() : marked) + s.slice(idx + 1);
}

/** "ni3 hao3" / "ni3hao3" / "xie4xie" -> "nǐ hǎo" / "nǐhǎo" / "xièxie". Leaves already-marked text alone. */
export function numberedToMarked(input: string): string {
  return input.replace(/([a-zA-ZüÜvV:]+?)([0-5])/g, (_, syl: string, t: string) => markSyllable(syl.replace(/u:/g, 'ü'), Number(t)));
}

/** "nǐhǎo" -> "ni3hao3" (neutral tone gets 5). */
export function markedToNumbered(pinyin: string): string {
  const segs = segment(pinyin);
  if (!segs) return pinyin;
  return segs.map((s) => stripTones(s).replace(/ü/g, 'v') + syllableTone(s)).join(' ');
}

export type PinyinVerdict = 'exact' | 'tones' | 'wrong';

/** Canonical comparable form: list of base+tone per syllable. */
function canon(p: string): { bases: string[]; tones: number[] } | null {
  const marked = numberedToMarked(p.normalize('NFC').toLowerCase().replace(/[.,!?。，！？]/g, ' ').trim());
  const segs = segment(marked);
  if (!segs) return null;
  return {
    bases: segs.map((s) => stripTones(s).toLowerCase().replace(/v/g, 'ü')),
    tones: segs.map(syllableTone),
  };
}

/**
 * Compare a typed pinyin answer with the target. Accepts tone marks or tone numbers,
 * any spacing, v for ü. 'tones' means the letters are right but at least one tone is wrong.
 */
export function comparePinyin(input: string, target: string): PinyinVerdict {
  const a = canon(input);
  const b = canon(target);
  if (!a || !b) return searchKey(input) === searchKey(target) ? 'tones' : 'wrong';
  if (a.bases.join('') !== b.bases.join('')) return 'wrong';
  if (a.tones.length !== b.tones.length) return 'tones';
  for (let i = 0; i < a.tones.length; i++) {
    // neutral tone may be typed as 5 / 0 / nothing; treat 5 == 5 only
    if (a.tones[i] !== b.tones[i]) return 'tones';
  }
  return 'exact';
}

/** Looks like pinyin (latin letters + optional tone marks/numbers) rather than English. */
export function looksLikePinyin(s: string): boolean {
  const t = s.trim();
  if (!t) return false;
  if (/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/i.test(t)) return true;
  if (/[a-z]+[1-5]/i.test(t)) return true;
  return false;
}

/** Every tonal variant of a syllable list, used for tone-mark distractors. */
export function toneVariants(pinyin: string, count = 3): string[] {
  const segs = segment(pinyin);
  if (!segs || !segs.length) return [];
  const bases = segs.map(stripTones);
  const tones = segs.map(syllableTone);
  const variants = new Set<string>();
  const target = pinyin.normalize('NFC');
  let guard = 0;
  while (variants.size < count && guard++ < 200) {
    const t = tones.slice();
    const k = Math.floor(Math.random() * t.length);
    let nt = 1 + Math.floor(Math.random() * 4);
    if (nt === t[k]) nt = (nt % 4) + 1;
    t[k] = nt;
    if (guard % 3 === 0 && t.length > 1) {
      const k2 = (k + 1) % t.length;
      t[k2] = 1 + Math.floor(Math.random() * 4);
    }
    const v = bases.map((b, i) => markSyllable(b, t[i])).join('');
    if (v !== target) variants.add(v);
  }
  return [...variants];
}

export const TONE_NAMES = ['', 'First tone (high, level)', 'Second tone (rising)', 'Third tone (dip)', 'Fourth tone (falling)', 'Neutral tone (light)'];
