// Question generation shared by Multiple Choice, Typing, Listening, Practice, Speed and Boss modes.
import type { Sentence, SkillKey, Strength, Word } from '../types';
import type { XpKind } from './xp';
import { sample, shuffle } from './scope';
import { segment, stripTones, syllableTone, markSyllable } from './pinyin';
import { weakestSkill, priority } from './mastery';
import { SENTENCES } from '../data/sentences';

export type QKind =
  | 'mc_meaning'
  | 'mc_hanzi'
  | 'mc_pinyin'
  | 'listen_hanzi'
  | 'listen_meaning'
  | 'type_hanzi'
  | 'type_english'
  | 'type_pinyin'
  | 'listen_type'
  | 'missing_word'
  | 'tone_pick'
  | 'sentence_order'
  | 'listen_sentence';

export const KIND_META: Record<QKind, { label: string; skill: SkillKey; also?: SkillKey[]; strength: Strength; xp: XpKind; audio?: boolean; typed?: boolean }> = {
  mc_meaning: { label: 'Chinese → English', skill: 'recognition', strength: 'passive', xp: 'multiple' },
  mc_hanzi: { label: 'English → Chinese', skill: 'recognition', strength: 'passive', xp: 'multiple' },
  mc_pinyin: { label: 'Chinese → Pinyin', skill: 'pinyin', strength: 'passive', xp: 'multiple' },
  listen_hanzi: { label: 'Listen → Chinese', skill: 'listening', strength: 'passive', xp: 'listening', audio: true },
  listen_meaning: { label: 'Listen → Meaning', skill: 'listening', strength: 'passive', xp: 'listening', audio: true },
  type_hanzi: { label: 'English → Chinese (type)', skill: 'recall', strength: 'active', xp: 'typing', typed: true },
  type_english: { label: 'Chinese → English (type)', skill: 'meaning', strength: 'active', xp: 'typing', typed: true },
  type_pinyin: { label: 'English → Pinyin (type)', skill: 'pinyin', also: ['recall'], strength: 'active', xp: 'typing', typed: true },
  listen_type: { label: 'Listen → Type', skill: 'listening', also: ['recall'], strength: 'active', xp: 'typing', audio: true, typed: true },
  missing_word: { label: 'Missing word', skill: 'sentence', strength: 'active', xp: 'typing', typed: true },
  tone_pick: { label: 'Pick the tones', skill: 'pinyin', strength: 'passive', xp: 'tone' },
  sentence_order: { label: 'Build the sentence', skill: 'sentence', strength: 'active', xp: 'sentence' },
  listen_sentence: { label: 'Listen & rebuild', skill: 'listening', also: ['sentence'], strength: 'active', xp: 'sentence', audio: true },
};

export interface Option {
  id: string;
  label: string;
  hanzi?: boolean;
  pinyin?: boolean;
  correct: boolean;
}

export interface Question {
  key: string;
  kind: QKind;
  word?: Word;
  sentence?: Sentence;
  options?: Option[];
  /** for tone_pick: index of the syllable being tested and its tone */
  focus?: { index: number; tone: number };
  /** for missing_word */
  blanked?: string;
  tokens?: string[];
  audioText?: string;
}

let counter = 0;
const key = () => `q${Date.now().toString(36)}${counter++}`;

function distractors(word: Word, pool: Word[], n: number, keyFn: (w: Word) => string): Word[] {
  const target = keyFn(word);
  const seen = new Set([target]);
  const same = shuffle(pool.filter((w) => w.id !== word.id && w.pos === word.pos));
  const other = shuffle(pool.filter((w) => w.id !== word.id && w.pos !== word.pos));
  const out: Word[] = [];
  for (const w of [...same, ...other]) {
    const k = keyFn(w);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(w);
    if (out.length >= n) break;
  }
  return out;
}

function mc(word: Word, pool: Word[], keyFn: (w: Word) => string, kind: 'hanzi' | 'pinyin' | 'english'): Option[] | null {
  const ds = distractors(word, pool, 3, keyFn);
  if (ds.length < 2) return null;
  return shuffle([word, ...ds]).map((w) => ({
    id: w.id,
    label: keyFn(w),
    hanzi: kind === 'hanzi',
    pinyin: kind === 'pinyin',
    correct: w.id === word.id,
  }));
}

export function tonePick(word: Word): Question | null {
  const segs = segment(word.pinyin);
  if (!segs || !segs.length) return null;
  const tones = segs.map(syllableTone);
  // pick a syllable that isn't neutral when possible
  const candidates = tones.map((t, i) => i).filter((i) => tones[i] !== 5);
  if (!candidates.length) return null;
  const index = candidates[Math.floor(Math.random() * candidates.length)];
  const bases = segs.map(stripTones);
  const options: Option[] = [1, 2, 3, 4].map((t) => {
    const label = bases.map((b, i) => (i === index ? markSyllable(b, t) : segs[i])).join('');
    return { id: `t${t}`, label, pinyin: true, correct: t === tones[index] };
  });
  return { key: key(), kind: 'tone_pick', word, options, focus: { index, tone: tones[index] } };
}

function blank(word: Word): string | null {
  if (!word.exampleZh || !word.exampleZh.includes(word.hanzi)) return null;
  return word.exampleZh.replace(word.hanzi, '＿'.repeat(Math.max(2, Array.from(word.hanzi).length)));
}

export function buildQuestion(kind: QKind, word: Word | undefined, pool: Word[], sentence?: Sentence): Question | null {
  switch (kind) {
    case 'sentence_order':
    case 'listen_sentence': {
      const s = sentence ?? pickSentence(word ? [word] : pool);
      if (!s) return null;
      return { key: key(), kind, sentence: s, tokens: scramble(s.tokens), audioText: s.display };
    }
  }
  if (!word) return null;
  switch (kind) {
    case 'mc_meaning': {
      const o = mc(word, pool, (w) => w.definition, 'english');
      return o && { key: key(), kind, word, options: o };
    }
    case 'mc_hanzi': {
      const o = mc(word, pool, (w) => w.hanzi, 'hanzi');
      return o && { key: key(), kind, word, options: o };
    }
    case 'mc_pinyin': {
      const o = mc(word, pool, (w) => w.pinyin, 'pinyin');
      return o && { key: key(), kind, word, options: o };
    }
    case 'listen_hanzi': {
      const o = mc(word, pool, (w) => w.hanzi, 'hanzi');
      return o && { key: key(), kind, word, options: o, audioText: word.hanzi };
    }
    case 'listen_meaning': {
      const o = mc(word, pool, (w) => w.definition, 'english');
      return o && { key: key(), kind, word, options: o, audioText: word.hanzi };
    }
    case 'type_hanzi':
    case 'type_english':
    case 'type_pinyin':
      return { key: key(), kind, word };
    case 'listen_type':
      return { key: key(), kind, word, audioText: word.hanzi };
    case 'missing_word': {
      const b = blank(word);
      return b ? { key: key(), kind, word, blanked: b, audioText: word.exampleZh } : null;
    }
    case 'tone_pick':
      return tonePick(word);
  }
  return null;
}

export function scramble(tokens: string[]): string[] {
  if (tokens.length < 2) return tokens.slice();
  for (let i = 0; i < 10; i++) {
    const s = shuffle(tokens);
    if (s.join('|') !== tokens.join('|')) return s;
  }
  return tokens.slice().reverse();
}

/** Prefer curated sentences that contain words from the current scope. */
export function pickSentence(words: Word[], maxLevel = 5, exclude: Set<string> = new Set()): Sentence | undefined {
  const avail = SENTENCES.filter((s) => s.level <= maxLevel && !exclude.has(s.id));
  const pool = avail.length ? avail : SENTENCES;
  const hanzi = words.map((w) => w.hanzi);
  const related = pool.filter((s) => hanzi.some((h) => s.display.includes(h)));
  const from = related.length && Math.random() < 0.75 ? related : pool;
  return from[Math.floor(Math.random() * from.length)];
}

/** Library words that appear in a curated sentence (their sentence-usage skill gets credit). */
export function wordsInSentence(s: Sentence, words: Word[]): Word[] {
  return words.filter((w) => (Array.from(w.hanzi).length >= 2 ? s.display.includes(w.hanzi) : s.tokens.includes(w.hanzi)));
}

/** Build a quiz: each word gets one of the allowed kinds; kinds that don't apply are skipped. */
export function buildQuiz(words: Word[], pool: Word[], kinds: QKind[], count: number): Question[] {
  const out: Question[] = [];
  const list = words.slice(0, Math.max(count * 2, count));
  for (const w of list) {
    if (out.length >= count) break;
    for (const k of shuffle(kinds)) {
      const q = buildQuestion(k, w, pool);
      if (q) {
        out.push(q);
        break;
      }
    }
  }
  return out;
}

/** Targeted practice: ask each word in the form that trains its weakest skill. */
export function kindForWeakest(w: Word, audioOk: boolean): QKind {
  const s = weakestSkill(w.progress);
  const pick = (a: QKind[]) => a[Math.floor(Math.random() * a.length)];
  switch (s) {
    case 'recognition':
      return pick(['mc_meaning', 'mc_hanzi']);
    case 'meaning':
      return 'type_english';
    case 'recall':
      return 'type_hanzi';
    case 'pinyin':
      return pick(['tone_pick', 'type_pinyin']);
    case 'listening':
      return audioOk ? pick(['listen_hanzi', 'listen_meaning', 'listen_type']) : 'mc_pinyin';
    case 'sentence':
      return w.exampleZh ? 'missing_word' : 'type_hanzi';
  }
}

export function buildPractice(words: Word[], pool: Word[], audioOk: boolean, count = 12): Question[] {
  const out: Question[] = [];
  for (const w of words) {
    if (out.length >= count) break;
    const first = kindForWeakest(w, audioOk);
    const q = buildQuestion(first, w, pool) ?? buildQuestion('mc_meaning', w, pool) ?? buildQuestion('type_english', w, pool);
    if (q) out.push(q);
  }
  return out;
}

export { sample };

/** The n words most worth practising right now (overdue, weak, favourites), in random order. */
export function prioritized(words: Word[], n: number): Word[] {
  return shuffle(
    words
      .map((w) => ({ w, p: priority(w) }))
      .sort((a, b) => b.p - a.p)
      .slice(0, n)
      .map((x) => x.w),
  );
}
