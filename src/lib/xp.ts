// XP, levels, combos, coins and anti-farming. XP is deliberately separate from mastery.

export const XP = {
  multiple: 5,
  flashcard: 5,
  match: 10,
  listening: 15,
  typing: 20,
  sentence: 25,
  tone: 8,
  speed: 4,
  newlyMastered: 50,
  dailyGoal: 100,
  boss: 200,
} as const;

export type XpKind = keyof typeof XP;

export function comboMultiplier(combo: number): number {
  if (combo >= 20) return 2;
  if (combo >= 10) return 1.5;
  if (combo >= 5) return 1.25;
  return 1;
}

/** XP needed to go from `level` to `level + 1`. Grows with each level. */
export function xpToNext(level: number): number {
  return Math.round(100 + (level - 1) * 60 + Math.pow(level - 1, 1.6) * 8);
}

export function levelInfo(totalXp: number): { level: number; into: number; need: number; pct: number } {
  let level = 1;
  let rest = Math.max(0, totalXp);
  while (rest >= xpToNext(level)) {
    rest -= xpToNext(level);
    level++;
  }
  const need = xpToNext(level);
  return { level, into: rest, need, pct: rest / need };
}

/**
 * Diminishing returns for answering the same word in the same mode many times in one day,
 * and for very easy questions on words that are already mastered.
 */
export function farmFactor(repeatsToday: number, mastery: number, passive: boolean): number {
  let f = repeatsToday <= 1 ? 1 : repeatsToday === 2 ? 0.6 : repeatsToday === 3 ? 0.35 : 0.15;
  if (passive && mastery >= 90) f *= 0.5;
  return f;
}

/** Coins: 1 per 10 XP earned. */
export const coinsFor = (xp: number) => Math.floor(xp / 10);
