// Checking typed answers (Chinese characters, English meanings).
import type { Word } from '../types';
import { comparePinyin, looksLikePinyin, type PinyinVerdict } from './pinyin';

const PUNCT = /[\s。，、！？!?,.;；：:“”"'‘’（）()…\-]/g;
export const cleanHanzi = (s: string) => s.normalize('NFC').replace(PUNCT, '');

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

const STOP = /^(to|a|an|the|be)\s+/;
function normEn(s: string) {
  return s
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9' ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(STOP, '')
    .replace(STOP, '');
}

/** All acceptable English answers for a definition like "to think; to feel (opinion)". */
export function englishVariants(def: string): string[] {
  const parts = def.split(/[;,/:]/).map(normEn).filter(Boolean);
  const whole = normEn(def);
  return Array.from(new Set([...parts, whole]));
}

export function checkEnglish(input: string, def: string): boolean {
  const a = normEn(input);
  if (!a) return false;
  for (const v of englishVariants(def)) {
    if (a === v) return true;
    const tol = v.length >= 9 ? 2 : v.length >= 5 ? 1 : 0;
    if (tol && levenshtein(a, v) <= tol) return true;
  }
  return false;
}

export type ChineseVerdict = 'exact' | 'tones' | 'wrong';

/** Accept the Chinese answer as characters (simplified or traditional) or as pinyin with tones. */
export function checkChinese(input: string, w: Pick<Word, 'hanzi' | 'traditional' | 'pinyin'>): { verdict: ChineseVerdict; via: 'hanzi' | 'pinyin' } {
  const t = input.trim();
  if (/[㐀-鿿]/.test(t)) {
    const c = cleanHanzi(t);
    const ok = c === cleanHanzi(w.hanzi) || (!!w.traditional && c === cleanHanzi(w.traditional));
    return { verdict: ok ? 'exact' : 'wrong', via: 'hanzi' };
  }
  const v: PinyinVerdict = comparePinyin(t, w.pinyin);
  return { verdict: v, via: 'pinyin' };
}

export function checkPinyin(input: string, target: string): PinyinVerdict {
  return comparePinyin(input, target);
}

export { looksLikePinyin };

/** Character-level diff for showing corrections: marks which typed characters were wrong. */
export function diffChars(typed: string, target: string): { ch: string; ok: boolean }[] {
  const a = Array.from(typed);
  const b = Array.from(target);
  return b.map((ch, i) => ({ ch, ok: a[i] === ch }));
}
