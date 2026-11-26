// Persistent local database (IndexedDB via Dexie).
// All app data lives here. To add cloud sync later (e.g. Supabase), mirror these tables
// server-side and sync from this module; UI code only talks to db/record/* helpers.
import Dexie, { type Table } from 'dexie';
import type { Attempt, Profile, Session, Settings, Snapshot, VocabSet, Word } from '../types';
import { SEED_WORDS } from '../data/seedWords';
import { FREE_ITEMS } from '../data/game';
import { newProgress, decayProgress, wordBand, wordMastery } from './mastery';
import { dayKey, DAY_MS, dayFromKey } from './date';

export class QuestDB extends Dexie {
  words!: Table<Word, string>;
  sets!: Table<VocabSet, string>;
  attempts!: Table<Attempt, number>;
  sessions!: Table<Session, number>;
  snapshots!: Table<Snapshot, string>;
  profile!: Table<Profile & { seeded?: boolean }, string>;

  constructor(name = 'chinesequest') {
    super(name);
    this.version(1).stores({
      words: 'id, hanzi, lesson, topic, hsk, createdAt, isSample',
      sets: 'id, name',
      attempts: '++id, day, mode, wordId, ts',
      sessions: '++id, day, mode, start',
      snapshots: 'day',
      profile: 'id',
    });
  }
}

export const db = new QuestDB();

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  showPinyin: true,
  toneColors: true,
  sound: true,
  autoAudio: true,
  voiceURI: '',
  rate: 0.9,
  dailyGoal: 150,
  newPerDay: 10,
  reduceMotion: false,
  showTraditional: false,
  hanziSize: 'lg',
  flashDirection: 'zh-en',
  name: '',
  activeScope: 'all',
  sidebarCollapsed: false,
};

export function defaultProfile(): Profile & { seeded?: boolean } {
  return {
    id: 'me',
    xp: 0,
    coins: 0,
    dailyXp: {},
    studySeconds: {},
    dailyGoalClaimed: {},
    achievements: {},
    highScores: {},
    bossesDefeated: {},
    owned: [...FREE_ITEMS],
    equipped: { theme: 'violet', avatar: '🐼', frame: 'none', effect: 'classic' },
    questsDone: {},
    toneStats: {},
    antiFarm: { day: dayKey(), counts: {} },
    activeDays: {},
    bestCombo: 0,
    matchLevel: {},
    comebacks: [],
    counters: { perfectRounds: 0, sentencesCorrect: 0, listeningCorrect: 0, wordsAdded: 0, bossWins: 0 },
    settings: { ...DEFAULT_SETTINGS },
    createdAt: Date.now(),
    seeded: false,
  };
}

export function makeWord(partial: Partial<Word> & { hanzi: string; pinyin: string; definition: string }): Word {
  const now = Date.now();
  return {
    id: uid(),
    traditional: '',
    pos: '',
    difficulty: 2,
    createdAt: now,
    favorite: false,
    isSample: false,
    ...partial,
    progress: partial.progress ?? newProgress(now),
  } as Word;
}

export function sampleWords(): Word[] {
  const now = Date.now();
  return SEED_WORDS.map((s, i) =>
    makeWord({ ...s, isSample: true, createdAt: now + i, progress: newProgress(now) }),
  );
}

/** Make sure a profile exists and old profiles get new fields. */
export async function getProfile(): Promise<Profile> {
  let p = await db.profile.get('me');
  if (!p) {
    p = defaultProfile();
    await db.profile.put(p);
  }
  return normalizeProfile(p);
}

export function normalizeProfile(p: Partial<Profile>): Profile {
  const d = defaultProfile();
  return {
    ...d,
    ...p,
    settings: { ...d.settings, ...(p.settings ?? {}) },
    counters: { ...d.counters, ...(p.counters ?? {}) },
    equipped: { ...d.equipped, ...(p.equipped ?? {}) },
    owned: Array.from(new Set([...(p.owned ?? []), ...FREE_ITEMS])),
  } as Profile;
}

export async function updateProfile(fn: (p: Profile) => void | Profile): Promise<Profile> {
  return db.transaction('rw', db.profile, async () => {
    const p = normalizeProfile((await db.profile.get('me')) ?? defaultProfile());
    const r = fn(p);
    const next = (r ?? p) as Profile;
    await db.profile.put(next);
    return next;
  });
}

export async function updateSettings(patch: Partial<Settings>) {
  return updateProfile((p) => {
    p.settings = { ...p.settings, ...patch };
  });
}

let initPromise: Promise<void> | null = null;

/** First run: create profile and seed sample vocabulary (only once, so removed samples stay removed). */
export function initDb(): Promise<void> {
  if (!initPromise) initPromise = doInit();
  return initPromise;
}

async function doInit() {
  await db.open();
  const p = (await db.profile.get('me')) as (Profile & { seeded?: boolean }) | undefined;
  if (!p) {
    const fresh = defaultProfile();
    fresh.seeded = true;
    await db.transaction('rw', db.profile, db.words, async () => {
      await db.profile.put(fresh);
      if ((await db.words.count()) === 0) await db.words.bulkAdd(sampleWords());
    });
  }
  await dailyMaintenance();
}

/** Once per day: apply forgetting decay to badly overdue words and store a snapshot. */
export async function dailyMaintenance(now = Date.now()) {
  const today = dayKey(now);
  const prof = await getProfile();
  if (prof.lastDecayDay !== today) {
    const last = prof.lastDecayDay ? dayFromKey(prof.lastDecayDay) : now;
    const days = Math.max(0, Math.round((now - last) / DAY_MS));
    if (days > 0) {
      const words = await db.words.toArray();
      const changed: Word[] = [];
      for (const w of words) {
        const np = decayProgress(w.progress, days, now);
        if (np) changed.push({ ...w, progress: np });
      }
      if (changed.length) await db.words.bulkPut(changed);
    }
    await updateProfile((p) => {
      p.lastDecayDay = today;
    });
  }
  await writeSnapshot(now);
}

export async function writeSnapshot(now = Date.now()) {
  const words = await db.words.toArray();
  const snap: Snapshot = { day: dayKey(now), mastered: 0, familiar: 0, learning: 0, needs: 0, notStudied: 0, total: words.length, avg: 0 };
  let sum = 0;
  for (const w of words) {
    snap[wordBand(w)]++;
    sum += wordMastery(w);
  }
  snap.avg = words.length ? Math.round(sum / words.length) : 0;
  await db.snapshots.put(snap);
}

/** Wipe learning progress but keep vocabulary and settings. */
export async function resetProgress() {
  await db.transaction('rw', [db.words, db.attempts, db.sessions, db.snapshots, db.profile], async () => {
    const words = await db.words.toArray();
    await db.words.bulkPut(words.map((w) => ({ ...w, progress: newProgress() })));
    await db.attempts.clear();
    await db.sessions.clear();
    await db.snapshots.clear();
    const old = normalizeProfile((await db.profile.get('me')) ?? defaultProfile());
    const fresh = defaultProfile();
    fresh.settings = old.settings;
    fresh.seeded = true;
    await db.profile.put(fresh);
  });
}

/** Delete everything and start over with sample words. */
export async function factoryReset() {
  await db.transaction('rw', [db.words, db.sets, db.attempts, db.sessions, db.snapshots, db.profile], async () => {
    await Promise.all([db.words.clear(), db.sets.clear(), db.attempts.clear(), db.sessions.clear(), db.snapshots.clear(), db.profile.clear()]);
    const fresh = defaultProfile();
    fresh.seeded = true;
    await db.profile.put(fresh);
    await db.words.bulkAdd(sampleWords());
  });
  await writeSnapshot();
}
