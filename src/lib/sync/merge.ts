// Conflict rules, used only when the same record changed both here and in the cloud.
import type { Profile, Word } from '../../types';

/** JSON with sorted keys: Postgres jsonb does not keep key order. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map((x) => stable(x ?? null)).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

const union = <T>(a: T[] = [], b: T[] = []) => Array.from(new Set([...a, ...b]));

/** Union of keys; where both have a number keep the larger, so totals are never double counted. */
function maxMap<T>(a: Record<string, T> = {}, b: Record<string, T> = {}, pick: (x: T, y: T) => T): Record<string, T> {
  const out = { ...b };
  for (const [k, v] of Object.entries(a)) out[k] = k in out ? pick(v, out[k]) : v;
  return out;
}

export function mergeProfile(local: Profile, remote: Profile): Profile {
  const max = (a = 0, b = 0) => Math.max(a, b);
  const nums = (k: 'dailyXp' | 'studySeconds' | 'activeDays' | 'highScores' | 'bossesDefeated' | 'matchLevel' | 'questsDone') => maxMap(local[k], remote[k], max);
  const counters = { ...remote.counters };
  for (const k of Object.keys(counters) as (keyof Profile['counters'])[]) counters[k] = max(local.counters?.[k], remote.counters[k]);
  return {
    ...remote,
    ...local, // settings and equipped items: this device wins
    xp: max(local.xp, remote.xp),
    coins: max(local.coins, remote.coins),
    bestCombo: max(local.bestCombo, remote.bestCombo),
    createdAt: Math.min(local.createdAt, remote.createdAt),
    dailyXp: nums('dailyXp'),
    studySeconds: nums('studySeconds'),
    activeDays: nums('activeDays'),
    highScores: nums('highScores'),
    bossesDefeated: nums('bossesDefeated'),
    matchLevel: nums('matchLevel'),
    questsDone: nums('questsDone'),
    dailyGoalClaimed: maxMap(local.dailyGoalClaimed, remote.dailyGoalClaimed, (a, b) => a || b),
    achievements: maxMap(local.achievements, remote.achievements, Math.min),
    toneStats: maxMap(local.toneStats, remote.toneStats, (a, b) => (a.t >= b.t ? a : b)),
    owned: union(local.owned, remote.owned),
    comebacks: union(local.comebacks, remote.comebacks),
    counters,
    antiFarm: (local.antiFarm?.day ?? '') >= (remote.antiFarm?.day ?? '') ? local.antiFarm : remote.antiFarm,
    lastDecayDay: [local.lastDecayDay, remote.lastDecayDay].filter(Boolean).sort().pop(),
  };
}

/** The more recently studied copy of a word wins; a tie goes to the cloud. */
export function mergeWord(local: Word, remote: Word): Word {
  return (local.progress.lastStudied ?? 0) > (remote.progress.lastStudied ?? 0) ? local : remote;
}
