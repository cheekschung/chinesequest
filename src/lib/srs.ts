// Adaptive spaced repetition.
// Ladder of intervals in days. Again repeats inside the session, Hard = 1d, Good = 3d, Easy = 7d,
// then continued successful reviews climb 14 -> 30 -> 60 -> 120.
import type { SrsState } from '../types';
import { addDays, startOfDay } from './date';

export const LADDER = [1, 3, 7, 14, 30, 60, 120];
export type Rating = 'again' | 'hard' | 'good' | 'easy';

export function newSrs(now = Date.now()): SrsState {
  return { step: -1, interval: 0, due: now, reps: 0, lapses: 0 };
}

/** Due timestamp lands at the start of the target day so "due today" is stable all day. */
function dueIn(days: number, now: number) {
  return startOfDay(addDays(now, days));
}

export function schedule(s: SrsState, rating: Rating, now = Date.now()): SrsState {
  const next: SrsState = { ...s, lastReview: now };
  switch (rating) {
    case 'again':
      next.step = -1;
      next.interval = 0;
      next.due = now; // stays due: repeated within the current session
      next.lapses = s.lapses + (s.reps > 0 ? 1 : 0);
      next.reps = 0;
      break;
    case 'hard': {
      // first time = 1 day, otherwise fall back one rung (never below 1 day)
      next.step = s.step <= 0 ? 0 : s.step - 1;
      next.interval = LADDER[next.step];
      next.due = dueIn(next.interval, now);
      next.reps = s.reps + 1;
      break;
    }
    case 'good': {
      // first success = 3 days; afterwards one rung up
      const step = s.step < 1 ? 1 : Math.min(LADDER.length - 1, s.step + 1);
      next.step = step;
      next.interval = LADDER[step];
      next.due = dueIn(next.interval, now);
      next.reps = s.reps + 1;
      break;
    }
    case 'easy': {
      const step = s.step < 2 ? 2 : Math.min(LADDER.length - 1, s.step + 2);
      next.step = step;
      next.interval = LADDER[step];
      next.due = dueIn(next.interval, now);
      next.reps = s.reps + 1;
      break;
    }
  }
  return next;
}

/** A word is due if it has been studied before and its due time has passed. */
export function isDue(s: SrsState, now = Date.now()): boolean {
  return s.lastReview !== undefined && s.due <= now;
}

export function overdueDays(s: SrsState, now = Date.now()): number {
  if (!s.lastReview) return 0;
  return Math.max(0, (now - s.due) / 86_400_000);
}

/**
 * Translate a non-flashcard answer into a rating. Only words that are actually due (or new)
 * advance on the ladder, so grinding a game can't push a word months into the future.
 */
export function ratingFromAnswer(correct: boolean, strength: 'passive' | 'self' | 'active'): Rating {
  if (!correct) return strength === 'passive' ? 'hard' : 'again';
  // recognising a word in multiple choice is weaker evidence than producing it
  return strength === 'passive' ? 'hard' : 'good';
}
