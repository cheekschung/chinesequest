// Aggregations for the dashboard and analytics. Everything is derived from stored activity.
import type { Attempt, GameMode, Profile, Session, SkillKey, Word } from '../types';
import { SKILLS } from '../types';
import { wordMastery, bandOf } from './mastery';
import { isDue } from './srs';
import { dayKey, lastNDays, weekDays, addDays, startOfDay, dayFromKey } from './date';
import { tonesOf } from './pinyin';

export const MODE_LABEL: Record<GameMode, string> = {
  flashcards: 'Flashcards',
  matching: 'Matching',
  sentence: 'Sentence Builder',
  multiple: 'Multiple Choice',
  typing: 'Typing',
  listening: 'Listening',
  tones: 'Pinyin & Tones',
  speed: 'Speed',
  review: 'Daily Review',
  practice: 'Practice',
  boss: 'Boss Battle',
};

export const MODE_ROUTE: Record<GameMode, string> = {
  flashcards: '/flashcards',
  matching: '/matching',
  sentence: '/sentence',
  multiple: '/multiple',
  typing: '/typing',
  listening: '/listening',
  tones: '/tones',
  speed: '/speed',
  review: '/review',
  practice: '/practice',
  boss: '/boss',
};

export function overview(words: Word[], profile: Profile, attempts: Attempt[], now = Date.now()) {
  const bands = { notStudied: 0, needs: 0, learning: 0, familiar: 0, mastered: 0 };
  let sum = 0;
  let due = 0;
  for (const w of words) {
    const m = wordMastery(w);
    sum += m;
    bands[bandOf(m)]++;
    if (isDue(w.progress.srs, now)) due++;
  }
  const correct = attempts.filter((a) => a.correct).length;
  const studySec = Object.values(profile.studySeconds).reduce((a, b) => a + b, 0);
  const week = weekDays(now);
  const monthStart = new Date(startOfDay(now));
  monthStart.setDate(1);
  const monthKeys = Object.keys(profile.dailyXp).filter((k) => dayFromKey(k) >= monthStart.getTime());
  const weekAttempts = attempts.filter((a) => week.includes(a.day));
  const monthAttempts = attempts.filter((a) => a.ts >= monthStart.getTime());
  const sumKeys = (rec: Record<string, number>, keys: string[]) => keys.reduce((n, k) => n + (rec[k] ?? 0), 0);
  return {
    total: words.length,
    bands,
    avgMastery: words.length ? sum / words.length : 0,
    masteredPct: words.length ? (bands.mastered / words.length) * 100 : 0,
    due,
    accuracy: attempts.length ? correct / attempts.length : 0,
    attempts: attempts.length,
    studySec,
    week: {
      xp: sumKeys(profile.dailyXp, week),
      sec: sumKeys(profile.studySeconds, week),
      answers: weekAttempts.length,
      acc: weekAttempts.length ? weekAttempts.filter((a) => a.correct).length / weekAttempts.length : 0,
      days: week.filter((k) => (profile.activeDays[k] ?? 0) > 0).length,
      words: new Set(weekAttempts.map((a) => a.wordId).filter(Boolean)).size,
    },
    month: {
      xp: sumKeys(profile.dailyXp, monthKeys),
      sec: sumKeys(profile.studySeconds, Object.keys(profile.studySeconds).filter((k) => dayFromKey(k) >= monthStart.getTime())),
      answers: monthAttempts.length,
      acc: monthAttempts.length ? monthAttempts.filter((a) => a.correct).length / monthAttempts.length : 0,
      days: Object.keys(profile.activeDays).filter((k) => dayFromKey(k) >= monthStart.getTime() && profile.activeDays[k] > 0).length,
      words: new Set(monthAttempts.map((a) => a.wordId).filter(Boolean)).size,
    },
  };
}

export function weekSeries(profile: Profile, now = Date.now()) {
  return weekDays(now).map((k) => ({
    day: k,
    label: new Date(dayFromKey(k)).toLocaleDateString(undefined, { weekday: 'short' }),
    xp: profile.dailyXp[k] ?? 0,
    min: Math.round((profile.studySeconds[k] ?? 0) / 60),
    isToday: k === dayKey(now),
  }));
}

export function dailySeries(profile: Profile, attempts: Attempt[], n: number, now = Date.now()) {
  const byDay = new Map<string, { c: number; t: number }>();
  for (const a of attempts) {
    const s = byDay.get(a.day) ?? { c: 0, t: 0 };
    s.t++;
    if (a.correct) s.c++;
    byDay.set(a.day, s);
  }
  return lastNDays(n, now).map((k) => {
    const s = byDay.get(k);
    return {
      day: k,
      label: new Date(dayFromKey(k)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      xp: profile.dailyXp[k] ?? 0,
      min: Math.round(((profile.studySeconds[k] ?? 0) / 60) * 10) / 10,
      answers: s?.t ?? 0,
      acc: s && s.t ? Math.round((s.c / s.t) * 100) : null,
    };
  });
}

export function groupAccuracy<T extends string>(items: { key: T; correct: boolean }[]) {
  const m = new Map<T, { c: number; t: number }>();
  for (const i of items) {
    const s = m.get(i.key) ?? { c: 0, t: 0 };
    s.t++;
    if (i.correct) s.c++;
    m.set(i.key, s);
  }
  return [...m.entries()].map(([key, s]) => ({ key, acc: Math.round((s.c / s.t) * 100), total: s.t, correct: s.c }));
}

export function accuracyByMode(attempts: Attempt[]) {
  return groupAccuracy(attempts.map((a) => ({ key: a.mode, correct: a.correct }))).map((r) => ({ ...r, label: MODE_LABEL[r.key] }));
}

export function accuracyByWordField(attempts: Attempt[], words: Word[], field: 'topic' | 'pos' | 'lesson') {
  const byId = new Map(words.map((w) => [w.id, w]));
  const items: { key: string; correct: boolean }[] = [];
  for (const a of attempts) {
    if (!a.wordId) continue;
    const w = byId.get(a.wordId);
    const k = (w?.[field] as string | undefined) || 'Other';
    if (w) items.push({ key: k, correct: a.correct });
  }
  return groupAccuracy(items).sort((a, b) => b.total - a.total);
}

export function skillAverages(words: Word[]) {
  const studied = words.filter((w) => w.progress.lastStudied);
  return SKILLS.map((s) => {
    const vals = studied.map((w) => w.progress.skills[s.key]);
    const att = vals.reduce((n, v) => n + v.correct + v.incorrect, 0);
    const avg = studied.length ? vals.reduce((n, v) => n + v.score, 0) / studied.length : 0;
    return { key: s.key as SkillKey, label: s.label, value: Math.round(avg * 100), attempts: att };
  });
}

export function mostMissed(words: Word[], n = 10) {
  return words
    .filter((w) => w.progress.incorrect > 0)
    .sort((a, b) => b.progress.incorrect - a.progress.incorrect || a.progress.correct - b.progress.correct)
    .slice(0, n);
}

/** Retention = share of scheduled reviews (word was due) answered correctly. */
export function retention(attempts: Attempt[]) {
  const due = attempts.filter((a) => a.wasDue && a.wordId && a.mode !== 'practice');
  const reviewed = due.filter((a) => a.strength !== 'passive' || a.mode === 'review');
  const pool = reviewed.length ? reviewed : due;
  return { rate: pool.length ? pool.filter((a) => a.correct).length / pool.length : 0, total: pool.length };
}

export function heatmap(profile: Profile, weeks = 26, now = Date.now()) {
  // start on a Monday, `weeks` weeks back
  const today = startOfDay(now);
  const dow = (new Date(today).getDay() + 6) % 7;
  const start = addDays(today, -dow - (weeks - 1) * 7);
  const cols: { day: string; xp: number; count: number; future: boolean }[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const t = addDays(start, w * 7 + d);
      const k = dayKey(t);
      col.push({ day: k, xp: profile.dailyXp[k] ?? 0, count: profile.activeDays[k] ?? 0, future: t > today });
    }
    cols.push(col);
  }
  return cols;
}

/** Tone accuracy by tone from tone drills, plus word-level tone accuracy from pinyin answers. */
export function toneBreakdown(profile: Profile) {
  return [1, 2, 3, 4, 5].map((t) => {
    const s = profile.toneStats[String(t)] ?? { c: 0, t: 0 };
    return { tone: t, label: t === 5 ? 'Neutral' : `Tone ${t}`, acc: s.t ? Math.round((s.c / s.t) * 100) : 0, total: s.t };
  });
}

export function sessionsByMode(sessions: Session[]) {
  const m = new Map<GameMode, number>();
  for (const s of sessions) m.set(s.mode, (m.get(s.mode) ?? 0) + 1);
  return m;
}

export { tonesOf };
