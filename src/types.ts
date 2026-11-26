// Core data types for ChineseQuest.
// Everything here is persisted in IndexedDB (see lib/db.ts). Keep it serialisable.

export type SkillKey = 'recognition' | 'meaning' | 'recall' | 'pinyin' | 'listening' | 'sentence';

export const SKILLS: { key: SkillKey; label: string; weight: number; hint: string }[] = [
  { key: 'recognition', label: 'Character recognition', weight: 0.1, hint: 'See 汉字, know the word' },
  { key: 'meaning', label: 'English meaning recall', weight: 0.15, hint: 'See 汉字, produce the meaning' },
  { key: 'recall', label: 'Chinese recall', weight: 0.25, hint: 'See English, produce the Chinese' },
  { key: 'pinyin', label: 'Pinyin & tones', weight: 0.2, hint: 'Correct pronunciation and tones' },
  { key: 'listening', label: 'Listening', weight: 0.15, hint: 'Understand it by ear' },
  { key: 'sentence', label: 'Sentence usage', weight: 0.15, hint: 'Use it correctly in a sentence' },
];

/** passive = multiple choice / matching, self = flashcard self-rating, active = typed or built answer */
export type Strength = 'passive' | 'self' | 'active';

export interface SkillState {
  score: number; // 0..1
  correct: number;
  incorrect: number;
  lastDay?: string; // last day with a correct answer
}

export interface SrsState {
  step: number; // index into the interval ladder (-1 = brand new)
  interval: number; // days
  due: number; // timestamp
  reps: number;
  lapses: number;
  lastReview?: number;
}

export interface WordProgress {
  skills: Record<SkillKey, SkillState>;
  srs: SrsState;
  correct: number;
  incorrect: number;
  correctDays: string[]; // distinct YYYY-MM-DD days with at least one correct recall (max ~10 kept)
  firstStudied?: number;
  lastStudied?: number;
  masteredAt?: number; // first time it crossed 90%
  wasStruggling?: boolean; // ever been in "needs practice" after real attempts
}

export interface Word {
  id: string;
  hanzi: string;
  traditional?: string;
  pinyin: string; // with tone marks
  definition: string;
  pos: string;
  exampleZh?: string;
  examplePinyin?: string;
  exampleEn?: string;
  difficulty: number; // 1..5
  hsk?: number;
  lesson?: string;
  topic?: string;
  favorite?: boolean;
  isSample?: boolean;
  createdAt: number;
  progress: WordProgress;
}

export interface VocabSet {
  id: string;
  name: string;
  wordIds: string[];
  createdAt: number;
}

export type GameMode =
  | 'flashcards'
  | 'matching'
  | 'sentence'
  | 'multiple'
  | 'typing'
  | 'listening'
  | 'tones'
  | 'speed'
  | 'review'
  | 'practice'
  | 'boss';

export interface Attempt {
  id?: number;
  ts: number;
  day: string;
  mode: GameMode;
  wordId?: string;
  skill?: SkillKey;
  correct: boolean;
  xp: number;
  strength?: Strength;
  tone?: number; // 1..5 for tone drills
  sentenceId?: string;
  wasDue?: boolean;
}

export interface Session {
  id?: number;
  mode: GameMode;
  day: string;
  start: number;
  end: number;
  correct: number;
  total: number;
  xp: number;
  score?: number;
  label?: string;
}

export interface Snapshot {
  day: string;
  mastered: number;
  familiar: number;
  learning: number;
  needs: number;
  notStudied: number;
  total: number;
  avg: number;
}

export interface Settings {
  theme: 'dark' | 'light';
  showPinyin: boolean;
  toneColors: boolean;
  sound: boolean;
  autoAudio: boolean;
  voiceURI: string;
  rate: number;
  dailyGoal: number;
  newPerDay: number;
  reduceMotion: boolean;
  showTraditional: boolean;
  hanziSize: 'md' | 'lg' | 'xl';
  flashDirection: FlashDirection;
  name: string;
  activeScope: string; // 'all' | 'set:<id>' | 'lesson:<x>' | 'topic:<x>' | 'hsk:<n>' | 'fav'
  sidebarCollapsed: boolean;
}

export type FlashDirection = 'zh-en' | 'en-zh' | 'zh-py' | 'py-zh' | 'audio-en';

export interface Profile {
  id: 'me';
  xp: number;
  coins: number;
  dailyXp: Record<string, number>;
  studySeconds: Record<string, number>;
  dailyGoalClaimed: Record<string, boolean>;
  achievements: Record<string, number>;
  highScores: Record<string, number>;
  bossesDefeated: Record<string, number>;
  owned: string[];
  equipped: { theme: string; avatar: string; frame: string; effect: string };
  questsDone: Record<string, number>; // `${day}:${questId}` or `${week}:${id}`
  toneStats: Record<string, { c: number; t: number }>; // '1'..'5'
  antiFarm: { day: string; counts: Record<string, number> };
  activeDays: Record<string, number>; // attempts per day
  bestCombo: number;
  matchLevel: Record<string, number>; // adaptive difficulty per match type
  lastDecayDay?: string;
  comebacks: string[]; // word ids that went from struggling to mastered
  counters: {
    perfectRounds: number;
    sentencesCorrect: number;
    listeningCorrect: number;
    wordsAdded: number;
    bossWins: number;
  };
  settings: Settings;
  createdAt: number;
}

export type MasteryBand = 'notStudied' | 'needs' | 'learning' | 'familiar' | 'mastered';

export interface Sentence {
  id: string;
  level: number;
  category: SentenceCategory;
  tokens: string[]; // canonical order
  alternatives?: string[][];
  display: string; // with punctuation
  pinyin: string;
  english: string;
  grammar: string;
  pitfall?: string;
  altNote?: string;
}

export type SentenceCategory =
  | 'svo'
  | 'time-place'
  | 'measure'
  | 'negation'
  | 'question'
  | 'adverb'
  | 'aspect'
  | 'ba-bei'
  | 'complex';
