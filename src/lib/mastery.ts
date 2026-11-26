// Intelligent mastery engine.
// Each word tracks six skills independently. Overall mastery is a weighted blend where active
// recall (typing, building sentences) counts more than recognition (multiple choice).
import type { MasteryBand, SkillKey, SkillState, Strength, Word, WordProgress } from '../types';
import { SKILLS } from '../types';
import { DAY_MS, addDays, dayKey, startOfDay } from './date';
import { LADDER, newSrs, schedule, type Rating } from './srs';

export const emptySkill = (): SkillState => ({ score: 0, correct: 0, incorrect: 0 });

export function newProgress(now = Date.now()): WordProgress {
  return {
    skills: {
      recognition: emptySkill(),
      meaning: emptySkill(),
      recall: emptySkill(),
      pinyin: emptySkill(),
      listening: emptySkill(),
      sentence: emptySkill(),
    },
    srs: newSrs(now),
    correct: 0,
    incorrect: 0,
    correctDays: [],
  };
}

/** How much one correct answer moves a skill towards 1, by evidence strength. */
const GAIN: Record<Strength, number> = { passive: 0.22, self: 0.3, active: 0.4 };
/** How much a mistake keeps of the score. */
const KEEP: Record<Strength, number> = { passive: 0.75, self: 0.65, active: 0.6 };
/** Recognition-only evidence can't take a skill above this ceiling. */
const CEILING: Record<Strength, number> = { passive: 0.75, self: 0.95, active: 1 };

/** Words without an example sentence can't train sentence usage, so its weight is spread over the rest. */
export function rawMastery(p: WordProgress, hasExample = true): number {
  let total = 0;
  let weight = 0;
  for (const s of SKILLS) {
    if (!hasExample && s.key === 'sentence') continue;
    total += p.skills[s.key].score * s.weight;
    weight += s.weight;
  }
  return total / weight; // 0..1
}

/**
 * Overall mastery 0..100.
 * - 0 only if never attempted.
 * - Familiar (70+) needs correct recall on at least 2 different days.
 * - Mastered (90+) needs correct recall on at least 3 different days and a review interval >= 7 days.
 */
export function masteryOf(p: WordProgress, hasExample = true): number {
  const attempts = p.correct + p.incorrect;
  if (attempts === 0) return 0;
  let m = rawMastery(p, hasExample) * 100;
  const days = p.correctDays.length;
  if (days < 2) m = Math.min(m, 69);
  else if (days < 3 || p.srs.interval < 7) m = Math.min(m, 89);
  return Math.max(1, Math.round(m));
}

export function bandOf(m: number): MasteryBand {
  if (m <= 0) return 'notStudied';
  if (m < 40) return 'needs';
  if (m < 70) return 'learning';
  if (m < 90) return 'familiar';
  return 'mastered';
}

export const BAND_META: Record<MasteryBand, { label: string; color: string; range: string }> = {
  notStudied: { label: 'Not studied', color: 'rgb(var(--muted))', range: '0%' },
  needs: { label: 'Needs practice', color: 'rgb(var(--warn))', range: '1–39%' },
  learning: { label: 'Learning', color: 'rgb(var(--accent2))', range: '40–69%' },
  familiar: { label: 'Familiar', color: 'rgb(var(--accent))', range: '70–89%' },
  mastered: { label: 'Mastered', color: 'rgb(var(--good))', range: '90–100%' },
};

export const wordMastery = (w: Word) => masteryOf(w.progress, !!w.exampleZh);
export const wordBand = (w: Word) => bandOf(wordMastery(w));

export interface AnswerInput {
  skill: SkillKey;
  correct: boolean;
  strength: Strength;
  /** Explicit flashcard rating. Otherwise derived from correctness. */
  rating?: Rating;
  now?: number;
  hasExample?: boolean;
}

export interface AnswerOutcome {
  progress: WordProgress;
  before: number;
  after: number;
  newlyMastered: boolean;
  wasDue: boolean;
}

export function applyAnswer(p0: WordProgress, a: AnswerInput): AnswerOutcome {
  const now = a.now ?? Date.now();
  const today = dayKey(now);
  const ex = a.hasExample ?? true;
  const before = masteryOf(p0, ex);
  const p: WordProgress = structuredClone(p0);
  const sk = p.skills[a.skill];
  const studiedBefore = p0.srs.lastReview !== undefined;
  const wasDue = !studiedBefore || p0.srs.due <= now;

  if (a.correct) {
    const ceiling = CEILING[a.strength];
    if (sk.score < ceiling) sk.score = Math.min(ceiling, sk.score + (ceiling - sk.score) * GAIN[a.strength] * (a.rating === 'easy' ? 1.3 : a.rating === 'hard' ? 0.6 : 1));
    sk.correct++;
    sk.lastDay = today;
    p.correct++;
    // only real recall counts towards the "different days" rule
    if (a.strength !== 'passive' && !p.correctDays.includes(today)) {
      p.correctDays = [...p.correctDays, today].slice(-12);
    }
    // passive success also nudges related recognition
    if (a.skill !== 'recognition' && a.strength === 'active') {
      const r = p.skills.recognition;
      r.score = Math.min(1, r.score + (1 - r.score) * 0.1);
    }
  } else {
    sk.score *= KEEP[a.strength];
    sk.incorrect++;
    p.incorrect++;
  }

  // Spaced repetition: flashcard ratings always schedule. Game answers only move the schedule
  // when the word is due (or new), so grinding a game can't fast-forward a word by months.
  const rating: Rating | null = a.rating ?? (a.correct ? (a.strength === 'passive' ? null : 'good') : a.strength === 'passive' ? 'hard' : 'again');
  if (a.rating || wasDue || !a.correct) {
    if (rating) p.srs = schedule(p0.srs, rating, now);
    else if (wasDue) {
      // passive success on a due word: hold the current rung
      const step = Math.max(0, p0.srs.step);
      p.srs = { ...p0.srs, step, interval: LADDER[step], due: startOfDay(addDays(now, LADDER[step])), lastReview: now, reps: p0.srs.reps + 1 };
    }
  } else {
    p.srs = { ...p.srs, lastReview: p.srs.lastReview ?? now };
  }

  p.firstStudied ??= now;
  p.lastStudied = now;
  const after = masteryOf(p, ex);
  if (bandOf(after) === 'needs' && p.correct + p.incorrect >= 3) p.wasStruggling = true;
  const newlyMastered = after >= 90 && !p0.masteredAt;
  if (newlyMastered) p.masteredAt = now;
  return { progress: p, before, after, newlyMastered, wasDue };
}

/**
 * Forgetting: words whose review is badly overdue lose some skill each day they stay overdue.
 * Applied once per day on start-up. Returns the new progress or null if unchanged.
 */
export function decayProgress(p: WordProgress, days: number, now = Date.now()): WordProgress | null {
  if (!p.srs.lastReview) return null;
  const overdue = (now - p.srs.due) / DAY_MS;
  const grace = Math.max(3, p.srs.interval * 0.5);
  if (overdue <= grace) return null;
  const decayDays = Math.min(days, overdue - grace);
  if (decayDays <= 0) return null;
  const factor = Math.pow(0.985, decayDays); // ~1.5% per overdue day
  const q = structuredClone(p);
  for (const k of Object.keys(q.skills) as SkillKey[]) q.skills[k].score *= factor;
  // long gaps also erode the multi-day evidence
  if (overdue > 30 && q.correctDays.length > 1) q.correctDays = q.correctDays.slice(1);
  return q;
}

/** Priority for picking practice words: overdue and weak first, mastered still sometimes. */
export function priority(w: Word, now = Date.now()): number {
  const p = w.progress;
  const m = wordMastery(w);
  if (!p.srs.lastReview) return 40 + Math.random() * 10; // new
  const overdue = (now - p.srs.due) / DAY_MS;
  let score = (100 - m) * 0.8;
  if (overdue >= 0) score += 30 + Math.min(40, overdue * 4);
  score += Math.min(20, p.incorrect * 2 - p.correct * 0.5);
  if (w.favorite) score += 8;
  return score + Math.random() * 12;
}

/** Weakest skill of a word (for targeted practice). */
export function weakestSkill(p: WordProgress): SkillKey {
  let best: SkillKey = 'recognition';
  let low = Infinity;
  for (const s of SKILLS) {
    const v = p.skills[s.key].score - s.weight * 0.2; // tie-break towards heavier skills
    if (v < low) {
      low = v;
      best = s.key;
    }
  }
  return best;
}
