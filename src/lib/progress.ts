// Achievements, streaks, daily quests and weekly challenges. All computed from stored activity.
import type { Attempt, Profile, Session, Word } from '../types';
import { bandOf, wordMastery } from './mastery';
import { addDays, dayFromKey, dayKey, startOfDay, weekDays } from './date';
import { levelInfo } from './xp';
import { BOSSES } from '../data/game';

// ---------- streaks ----------
export function streaks(activeDays: Record<string, number>, now = Date.now()): { current: number; longest: number } {
  const days = Object.keys(activeDays).filter((d) => activeDays[d] > 0).sort();
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of days) {
    const t = dayFromKey(d);
    run = prev !== null && Math.round((t - prev) / 86_400_000) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = t;
  }
  // current streak: ends today or yesterday
  let current = 0;
  let cursor = startOfDay(now);
  if (!activeDays[dayKey(cursor)]) cursor = addDays(cursor, -1);
  while (activeDays[dayKey(cursor)]) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest: Math.max(longest, current) };
}

export function toneAccuracy(p: Profile): { acc: number; total: number; byTone: { tone: number; acc: number; total: number }[] } {
  let c = 0;
  let t = 0;
  const byTone = [1, 2, 3, 4, 5].map((tone) => {
    const s = p.toneStats[String(tone)] ?? { c: 0, t: 0 };
    c += s.c;
    t += s.t;
    return { tone, acc: s.t ? s.c / s.t : 0, total: s.t };
  });
  return { acc: t ? c / t : 0, total: t, byTone };
}

export const isLearned = (w: Word) => w.progress.correct > 0;

// ---------- achievements ----------
export interface AchCtx {
  words: Word[];
  profile: Profile;
}
export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  target: number;
  value: (c: AchCtx) => number;
  unit?: string;
}

const countBand = (c: AchCtx, min: number) => c.words.filter((w) => wordMastery(w) >= min).length;

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-steps', name: 'First Steps', desc: 'Learn 10 words', icon: '👣', target: 10, value: (c) => c.words.filter(isLearned).length },
  { id: 'first-master', name: 'First Mastery', desc: 'Master your first word', icon: '🌱', target: 1, value: (c) => countBand(c, 90) },
  { id: 'collector', name: 'Vocabulary Collector', desc: 'Learn 100 words', icon: '📚', target: 100, value: (c) => c.words.filter(isLearned).length },
  { id: 'warrior', name: 'Mandarin Warrior', desc: 'Master 250 words', icon: '🗡️', target: 250, value: (c) => countBand(c, 90) },
  { id: 'tone-master', name: 'Tone Master', desc: 'Reach 95% tone accuracy (50+ tone answers)', icon: '🎵', target: 95, unit: '%', value: (c) => { const t = toneAccuracy(c.profile); return t.total >= 50 ? Math.floor(t.acc * 100) : Math.min(94, Math.floor(t.acc * 100 * (t.total / 50))); } },
  { id: 'perfect-round', name: 'Perfect Round', desc: 'Complete a game without mistakes', icon: '💯', target: 1, value: (c) => c.profile.counters.perfectRounds },
  { id: 'week-streak', name: 'On a Roll', desc: 'Study 7 days in a row', icon: '🔥', target: 7, value: (c) => streaks(c.profile.activeDays).longest },
  { id: 'unstoppable', name: 'Unstoppable', desc: 'Reach a 30-day streak', icon: '☄️', target: 30, value: (c) => streaks(c.profile.activeDays).longest },
  { id: 'speed-demon', name: 'Speed Demon', desc: 'Answer 30 questions correctly in a 60-second challenge', icon: '⚡', target: 30, value: (c) => c.profile.highScores['speed-60-correct'] ?? 0 },
  { id: 'comeback-king', name: 'Comeback King', desc: 'Master 20 words that you once struggled with', icon: '👑', target: 20, value: (c) => c.profile.comebacks.length },
  { id: 'sentence-smith', name: 'Sentence Smith', desc: 'Build 50 correct sentences', icon: '🧩', target: 50, value: (c) => c.profile.counters.sentencesCorrect },
  { id: 'good-ears', name: 'Good Ears', desc: 'Get 100 listening answers right', icon: '🎧', target: 100, value: (c) => c.profile.counters.listeningCorrect },
  { id: 'combo-20', name: 'Combo Artist', desc: 'Reach a 20-answer combo', icon: '🌀', target: 20, value: (c) => c.profile.bestCombo },
  { id: 'boss-slayer', name: 'Boss Slayer', desc: 'Defeat your first boss', icon: '🐲', target: 1, value: (c) => Object.keys(c.profile.bossesDefeated).length },
  { id: 'overlord-down', name: 'Mandarin Legend', desc: 'Defeat all five bosses', icon: '🏯', target: BOSSES.length, value: (c) => Object.keys(c.profile.bossesDefeated).length },
  { id: 'level-10', name: 'Rising Scholar', desc: 'Reach level 10', icon: '🎓', target: 10, value: (c) => levelInfo(c.profile.xp).level },
  { id: 'xp-5000', name: 'Dedicated', desc: 'Earn 5,000 XP', icon: '💎', target: 5000, value: (c) => c.profile.xp },
  { id: 'curator', name: 'Curator', desc: 'Add 20 words of your own', icon: '✍️', target: 20, value: (c) => c.profile.counters.wordsAdded },
];

export function newlyUnlocked(ctx: AchCtx): AchievementDef[] {
  return ACHIEVEMENTS.filter((a) => !ctx.profile.achievements[a.id] && a.value(ctx) >= a.target);
}

// ---------- quests ----------
export interface QuestDef {
  id: string;
  text: string;
  target: number;
  icon: string;
  route: string;
}
export interface QuestData {
  attempts: Attempt[]; // today's (daily) or this week's (weekly)
  sessions: Session[];
  words: Word[];
  profile: Profile;
}

const DAILY_ROTATING: QuestDef[] = [
  { id: 'new5', text: 'Learn 5 new words', target: 5, icon: '🌱', route: '/flashcards?scope=new' },
  { id: 'sent3', text: 'Complete 3 sentences', target: 3, icon: '🧩', route: '/sentence' },
  { id: 'acc90', text: 'Get 90% accuracy in a game (8+ questions)', target: 1, icon: '🎯', route: '/multiple' },
  { id: 'tone15', text: 'Answer 15 tone questions', target: 15, icon: '🎵', route: '/tones' },
  { id: 'listen10', text: 'Get 10 listening answers right', target: 10, icon: '🎧', route: '/listening' },
  { id: 'type10', text: 'Type 10 correct answers', target: 10, icon: '⌨️', route: '/typing' },
];
const DAILY_FIXED: QuestDef[] = [
  { id: 'xp150', text: 'Earn 150 XP', target: 150, icon: '⚡', route: '/review' },
  { id: 'rev20', text: 'Review 20 vocabulary words', target: 20, icon: '🔁', route: '/review' },
];

function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function dailyQuests(day = dayKey()): QuestDef[] {
  const h = hash(day);
  const a = h % DAILY_ROTATING.length;
  let b = (h >>> 8) % DAILY_ROTATING.length;
  if (b === a) b = (b + 1) % DAILY_ROTATING.length;
  return [...DAILY_FIXED, DAILY_ROTATING[a], DAILY_ROTATING[b]];
}

export function dailyQuestProgress(q: QuestDef, d: QuestData, day = dayKey()): number {
  const t0 = startOfDay(dayFromKey(day));
  switch (q.id) {
    case 'xp150':
      return d.profile.dailyXp[day] ?? 0;
    case 'rev20':
      return new Set(d.attempts.filter((a) => a.wordId).map((a) => a.wordId)).size;
    case 'new5':
      return d.words.filter((w) => (w.progress.firstStudied ?? 0) >= t0).length;
    case 'sent3':
      return new Set(d.attempts.filter((a) => a.sentenceId && a.correct).map((a) => a.sentenceId)).size;
    case 'acc90':
      return d.sessions.some((s) => s.total >= 8 && s.correct / s.total >= 0.9) ? 1 : 0;
    case 'tone15':
      return d.attempts.filter((a) => a.tone !== undefined).length;
    case 'listen10':
      return d.attempts.filter((a) => a.skill === 'listening' && a.correct).length;
    case 'type10':
      return d.attempts.filter((a) => a.mode === 'typing' && a.correct).length;
  }
  return 0;
}

export const WEEKLY: QuestDef[] = [
  { id: 'wxp', text: 'Earn 1,000 XP this week', target: 1000, icon: '⚡', route: '/' },
  { id: 'wdays', text: 'Study on 5 different days', target: 5, icon: '📅', route: '/review' },
  { id: 'wmaster', text: 'Master 10 words this week', target: 10, icon: '🏆', route: '/review' },
  { id: 'wsent', text: 'Build 20 correct sentences', target: 20, icon: '🧩', route: '/sentence' },
  { id: 'wboss', text: 'Win a boss battle', target: 1, icon: '🐉', route: '/boss' },
];

export function weeklyProgress(q: QuestDef, d: QuestData, now = Date.now()): number {
  const days = weekDays(now);
  const t0 = dayFromKey(days[0]);
  switch (q.id) {
    case 'wxp':
      return days.reduce((n, k) => n + (d.profile.dailyXp[k] ?? 0), 0);
    case 'wdays':
      return days.filter((k) => (d.profile.activeDays[k] ?? 0) > 0).length;
    case 'wmaster':
      return d.words.filter((w) => (w.progress.masteredAt ?? 0) >= t0).length;
    case 'wsent':
      return d.attempts.filter((a) => a.sentenceId && a.correct).length;
    case 'wboss':
      return d.sessions.filter((s) => s.mode === 'boss' && s.score === 1).length;
  }
  return 0;
}

export const DAILY_REWARD = { xp: 20, coins: 15 };
export const WEEKLY_REWARD = { xp: 100, coins: 60 };

export function bandCounts(words: Word[]) {
  const c = { notStudied: 0, needs: 0, learning: 0, familiar: 0, mastered: 0 };
  for (const w of words) c[bandOf(wordMastery(w))]++;
  return c;
}
