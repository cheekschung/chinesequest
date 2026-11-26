// The single place where study activity is written. Every game calls recordAnswer / saveSession.
import type { GameMode, Profile, Session, SkillKey, Strength, Word } from '../types';
import { db, getProfile, normalizeProfile, updateProfile, writeSnapshot } from './db';
import { applyAnswer, wordMastery } from './mastery';
import type { Rating } from './srs';
import { XP, coinsFor, comboMultiplier, farmFactor, levelInfo, type XpKind } from './xp';
import { dayKey } from './date';
import { bus } from './bus';
import { ACHIEVEMENTS, newlyUnlocked, DAILY_REWARD, WEEKLY_REWARD } from './progress';
import { SHOP, BOSSES } from '../data/game';
import { sfx } from './sfx';

export interface AnswerRecord {
  mode: GameMode;
  correct: boolean;
  xpKind: XpKind;
  combo?: number; // combo count *including* this answer if correct
  wordId?: string;
  skill?: SkillKey;
  strength?: Strength;
  rating?: Rating;
  tone?: number; // 1..5 for tone drills
  sentenceId?: string;
  hintUsed?: boolean;
  xpScale?: number; // e.g. boss / speed tweaks
  /** identifies the item for anti-farming when there is no word or sentence */
  itemKey?: string;
  /** extra skills touched by the same answer (e.g. listening+recall) */
  alsoSkills?: SkillKey[];
}

export interface AnswerResult {
  xp: number;
  newlyMastered: boolean;
  mastery?: number;
  levelUp?: number;
}

let lastActivity = 0;
let snapshotTimer: ReturnType<typeof setTimeout> | null = null;

function studyDelta(now: number): number {
  const gap = lastActivity ? (now - lastActivity) / 1000 : 10;
  lastActivity = now;
  // count real study time only: long gaps (left the tab open) count as a short think
  return gap > 120 ? 15 : Math.max(1, gap);
}

/** Mark activity without an answer (e.g. flipping a flashcard) so study time stays accurate. */
export function touchActivity() {
  const now = Date.now();
  if (lastActivity && now - lastActivity < 120_000) return;
  lastActivity = now;
}

export async function recordAnswer(r: AnswerRecord): Promise<AnswerResult> {
  const now = Date.now();
  const today = dayKey(now);
  const strength = r.strength ?? 'passive';
  let result: AnswerResult = { xp: 0, newlyMastered: false };
  let word: Word | undefined;
  let levelBefore = 1;
  let levelAfter = 1;
  let goalReached = false;
  const delta = studyDelta(now);

  await db.transaction('rw', [db.words, db.attempts, db.profile], async () => {
    const prof = normalizeProfile((await db.profile.get('me'))!);
    levelBefore = levelInfo(prof.xp).level;
    let newlyMastered = false;
    let masteryBefore = 0;
    let wasDue = false;

    if (r.wordId) {
      word = await db.words.get(r.wordId);
      if (word && r.skill) {
        masteryBefore = wordMastery(word);
        let out = applyAnswer(word.progress, { skill: r.skill, correct: r.correct, strength, rating: r.rating, now, hasExample: !!word.exampleZh });
        for (const extra of r.alsoSkills ?? []) {
          // secondary skills: update the skill score only, keep the schedule from the main answer
          const o2 = applyAnswer(out.progress, { skill: extra, correct: r.correct, strength, now, hasExample: !!word.exampleZh });
          out = { ...o2, progress: { ...o2.progress, srs: out.progress.srs, correct: out.progress.correct, incorrect: out.progress.incorrect }, wasDue: out.wasDue, before: out.before, newlyMastered: out.newlyMastered || o2.newlyMastered };
        }
        wasDue = out.wasDue;
        word = { ...word, progress: out.progress };
        await db.words.put(word);
        newlyMastered = out.newlyMastered;
        result.mastery = out.after;
        if (newlyMastered && out.progress.wasStruggling && !prof.comebacks.includes(word.id)) prof.comebacks.push(word.id);
      }
    }

    // ----- XP -----
    let xp = 0;
    if (r.correct) {
      if (prof.antiFarm.day !== today) prof.antiFarm = { day: today, counts: {} };
      const key = `${r.mode}:${r.wordId ?? r.sentenceId ?? r.itemKey ?? r.tone ?? 'x'}`;
      const n = (prof.antiFarm.counts[key] ?? 0) + 1;
      prof.antiFarm.counts[key] = n;
      const factor = farmFactor(n, word ? masteryBefore : 0, strength === 'passive');
      xp = XP[r.xpKind] * comboMultiplier(r.combo ?? 0) * factor * (r.hintUsed ? 0.5 : 1) * (r.xpScale ?? 1);
      xp = Math.max(1, Math.round(xp));
    }
    if (newlyMastered) {
      xp += XP.newlyMastered;
      result.newlyMastered = true;
    }

    const prevTotal = prof.xp;
    prof.xp += xp;
    prof.coins += coinsFor(prevTotal + xp) - coinsFor(prevTotal);
    prof.dailyXp[today] = (prof.dailyXp[today] ?? 0) + xp;
    prof.activeDays[today] = (prof.activeDays[today] ?? 0) + 1;
    prof.studySeconds[today] = (prof.studySeconds[today] ?? 0) + delta;
    if (r.combo && r.combo > prof.bestCombo) prof.bestCombo = r.combo;
    if (r.tone) {
      const k = String(r.tone);
      const s = prof.toneStats[k] ?? { c: 0, t: 0 };
      prof.toneStats[k] = { c: s.c + (r.correct ? 1 : 0), t: s.t + 1 };
    }
    if (r.correct && r.sentenceId) prof.counters.sentencesCorrect++;
    if (r.correct && (r.skill === 'listening' || r.alsoSkills?.includes('listening'))) prof.counters.listeningCorrect++;

    // daily goal bonus
    if (!prof.dailyGoalClaimed[today] && prof.dailyXp[today] >= prof.settings.dailyGoal) {
      prof.dailyGoalClaimed[today] = true;
      prof.xp += XP.dailyGoal;
      prof.dailyXp[today] += XP.dailyGoal;
      prof.coins += 10;
      xp += XP.dailyGoal;
      goalReached = true;
    }

    levelAfter = levelInfo(prof.xp).level;
    await db.profile.put(prof);
    await db.attempts.add({
      ts: now,
      day: today,
      mode: r.mode,
      wordId: r.wordId,
      skill: r.skill,
      correct: r.correct,
      xp,
      strength,
      tone: r.tone,
      sentenceId: r.sentenceId,
      wasDue,
    });
    result.xp = xp;
  });

  if (result.xp > 0) bus.emit({ type: 'xp', amount: result.xp });
  if (result.newlyMastered && word) bus.emit({ type: 'mastered', hanzi: word.hanzi });
  if (goalReached) bus.emit({ type: 'goal' });
  if (levelAfter > levelBefore) {
    result.levelUp = levelAfter;
    bus.emit({ type: 'levelup', level: levelAfter });
  }
  await checkAchievements();
  scheduleSnapshot();
  return result;
}

function scheduleSnapshot() {
  if (snapshotTimer) clearTimeout(snapshotTimer);
  snapshotTimer = setTimeout(() => void writeSnapshot(), 1500);
}

export async function checkAchievements() {
  const [words, profile] = await Promise.all([db.words.toArray(), getProfile()]);
  const fresh = newlyUnlocked({ words, profile });
  if (!fresh.length) return;
  await updateProfile((p) => {
    for (const a of fresh) {
      p.achievements[a.id] = Date.now();
      p.coins += 25;
    }
  });
  for (const a of fresh) bus.emit({ type: 'achievement', id: a.id, name: a.name, icon: a.icon });
}

export async function saveSession(s: Omit<Session, 'id' | 'day' | 'end'> & { end?: number }) {
  const end = s.end ?? Date.now();
  const sess: Session = { ...s, end, day: dayKey(s.start) };
  await db.sessions.add(sess);
  if (s.total >= 5 && s.correct === s.total) {
    await updateProfile((p) => {
      p.counters.perfectRounds++;
    });
    await checkAchievements();
  }
  return sess;
}

/** Store a high score; returns true if it's a new personal best. */
export async function submitHighScore(key: string, value: number): Promise<boolean> {
  let best = false;
  await updateProfile((p) => {
    if ((p.highScores[key] ?? -Infinity) < value) {
      p.highScores[key] = value;
      best = true;
    }
  });
  if (best) await checkAchievements();
  return best;
}

export async function claimQuest(key: string, weekly: boolean) {
  const reward = weekly ? WEEKLY_REWARD : DAILY_REWARD;
  let ok = false;
  await updateProfile((p) => {
    if (p.questsDone[key]) return;
    p.questsDone[key] = Date.now();
    p.xp += reward.xp;
    p.coins += reward.coins;
    const today = dayKey();
    p.dailyXp[today] = (p.dailyXp[today] ?? 0) + reward.xp;
    ok = true;
  });
  if (ok) {
    sfx('reward');
    bus.emit({ type: 'xp', amount: reward.xp });
    await checkAchievements();
  }
  return ok;
}

export async function buyItem(id: string): Promise<string | null> {
  const item = SHOP.find((i) => i.id === id);
  if (!item) return 'Unknown item';
  let err: string | null = null;
  await updateProfile((p) => {
    if (p.owned.includes(id)) return;
    if (item.bossOnly) {
      err = 'This one is a boss reward.';
      return;
    }
    if (p.coins < item.price) {
      err = `You need ${item.price - p.coins} more coins.`;
      return;
    }
    p.coins -= item.price;
    p.owned.push(id);
  });
  if (!err) sfx('reward');
  return err;
}

export async function equipItem(id: string) {
  const item = SHOP.find((i) => i.id === id);
  if (!item) return;
  await updateProfile((p) => {
    if (!p.owned.includes(id)) return;
    p.equipped = { ...p.equipped, [item.kind]: item.value };
  });
}

export async function recordBossWin(bossId: string): Promise<{ xp: number; coins: number; reward?: string; first: boolean }> {
  const boss = BOSSES.find((b) => b.id === bossId)!;
  let first = false;
  let gained = { xp: 0, coins: 0 } as { xp: number; coins: number; reward?: string };
  await updateProfile((p: Profile) => {
    first = !p.bossesDefeated[bossId];
    const xp = first ? XP.boss : Math.round(XP.boss * 0.25); // replays give less
    const coins = first ? boss.coins : Math.round(boss.coins * 0.2);
    p.xp += xp;
    p.coins += coins;
    const today = dayKey();
    p.dailyXp[today] = (p.dailyXp[today] ?? 0) + xp;
    p.bossesDefeated[bossId] = p.bossesDefeated[bossId] ?? Date.now();
    p.counters.bossWins++;
    if (first && !p.owned.includes(boss.reward)) p.owned.push(boss.reward);
    gained = { xp, coins, reward: first ? boss.reward : undefined };
  });
  bus.emit({ type: 'xp', amount: gained.xp });
  await checkAchievements();
  return { ...gained, first };
}

export { ACHIEVEMENTS };

/** Credit (or debit) a skill on extra words without XP, e.g. every library word inside a built sentence. */
export async function recordSkillOnly(wordIds: string[], skill: SkillKey, correct: boolean, strength: Strength = 'active') {
  if (!wordIds.length) return;
  const now = Date.now();
  await db.transaction('rw', db.words, async () => {
    for (const id of wordIds) {
      const w = await db.words.get(id);
      if (!w) continue;
      const out = applyAnswer(w.progress, { skill, correct, strength, now, hasExample: !!w.exampleZh });
      // keep the review schedule: this is supporting evidence, not a review
      await db.words.put({ ...w, progress: { ...out.progress, srs: w.progress.srs.lastReview ? w.progress.srs : out.progress.srs } });
    }
  });
}

/** Round bonus XP (e.g. finishing a matching board accurately). Not tied to a single answer. */
export async function awardBonusXp(amount: number) {
  if (amount <= 0) return 0;
  const today = dayKey();
  await updateProfile((p) => {
    const prev = p.xp;
    p.xp += amount;
    p.coins += coinsFor(prev + amount) - coinsFor(prev);
    p.dailyXp[today] = (p.dailyXp[today] ?? 0) + amount;
  });
  bus.emit({ type: 'xp', amount });
  await checkAchievements();
  return amount;
}
