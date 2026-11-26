// Today's Study Plan and boss unlock rules, based on real progress.
import type { Profile, Word } from '../types';
import { BOSSES, type BossDef } from '../data/game';
import { wordMastery, bandOf } from './mastery';
import { isDue } from './srs';
import { toneAccuracy } from './progress';
import { skillAverages } from './stats';
import { startOfDay } from './date';

export interface BossStatus {
  boss: BossDef;
  unlocked: boolean;
  defeated: boolean;
  requirements: { text: string; done: boolean; progress?: string }[];
}

export function bossStatuses(words: Word[], profile: Profile): BossStatus[] {
  const studied = words.filter((w) => w.progress.lastStudied).length;
  const familiar = words.filter((w) => wordMastery(w) >= 70).length;
  const tone = toneAccuracy(profile);
  const sentences = profile.counters.sentencesCorrect;
  const beat = (id: string) => !!profile.bossesDefeated[id];
  const req: Record<string, BossStatus['requirements']> = {
    guardian: [{ text: 'Study 15 words', done: studied >= 15, progress: `${Math.min(studied, 15)}/15` }],
    tone: [
      { text: 'Defeat the Vocabulary Guardian', done: beat('guardian') },
      { text: 'Answer 40 tone questions', done: tone.total >= 40, progress: `${Math.min(tone.total, 40)}/40` },
    ],
    dragon: [
      { text: 'Defeat the Tone Master', done: beat('tone') },
      { text: 'Build 10 correct sentences', done: sentences >= 10, progress: `${Math.min(sentences, 10)}/10` },
    ],
    samurai: [
      { text: 'Defeat the Grammar Dragon', done: beat('dragon') },
      { text: 'Build 25 correct sentences', done: sentences >= 25, progress: `${Math.min(sentences, 25)}/25` },
      { text: 'Get 30 words to Familiar (70%+)', done: familiar >= 30, progress: `${Math.min(familiar, 30)}/30` },
    ],
    overlord: [
      { text: 'Defeat the Sentence Samurai', done: beat('samurai') },
      { text: 'Get 80 words to Familiar (70%+)', done: familiar >= 80, progress: `${Math.min(familiar, 80)}/80` },
      { text: 'Reach 85% tone accuracy (50+ answers)', done: tone.total >= 50 && tone.acc >= 0.85, progress: `${Math.round(tone.acc * 100)}%` },
    ],
  };
  return BOSSES.map((b) => {
    const r = req[b.id];
    return { boss: b, requirements: r, unlocked: r.every((x) => x.done), defeated: beat(b.id) };
  });
}

export interface PlanItem {
  id: string;
  icon: string;
  title: string;
  detail: string;
  route: string;
  minutes: number;
}

const SKILL_ROUTE: Record<string, { route: string; name: string }> = {
  recognition: { route: '/multiple', name: 'Multiple Choice' },
  meaning: { route: '/typing?dir=zh-en', name: 'Typing (Chinese → English)' },
  recall: { route: '/typing?dir=en-zh', name: 'Typing (English → Chinese)' },
  pinyin: { route: '/tones', name: 'Pinyin & Tones' },
  listening: { route: '/listening', name: 'Listening Challenge' },
  sentence: { route: '/sentence', name: 'Sentence Builder' },
};

export function studyPlan(words: Word[], profile: Profile, now = Date.now()): PlanItem[] {
  const items: PlanItem[] = [];
  const due = words.filter((w) => isDue(w.progress.srs, now)).length;
  const struggling = words.filter((w) => w.progress.lastStudied && bandOf(wordMastery(w)) === 'needs').length;
  const unstudied = words.filter((w) => !w.progress.lastStudied).length;
  const newToday = words.filter((w) => (w.progress.firstStudied ?? 0) >= startOfDay(now)).length;
  const newLeft = Math.max(0, profile.settings.newPerDay - newToday);

  if (!words.length) {
    return [{ id: 'add', icon: '➕', title: 'Add your vocabulary', detail: 'Your library is empty. Paste or import your school word list to start.', route: '/library', minutes: 5 }];
  }
  if (due > 0) items.push({ id: 'due', icon: '🔁', title: `Review ${due} due word${due === 1 ? '' : 's'}`, detail: 'Spaced-repetition reviews keep words from slipping away. Do these first.', route: '/review', minutes: Math.max(2, Math.round(due * 0.4)) });
  if (struggling > 0) items.push({ id: 'weak', icon: '🩹', title: `Fix ${Math.min(struggling, 12)} struggling word${struggling === 1 ? '' : 's'}`, detail: 'Targeted practice that drills each word in its weakest skill.', route: '/practice?scope=struggling', minutes: 6 });
  if (unstudied > 0 && newLeft > 0) items.push({ id: 'new', icon: '🌱', title: `Learn ${Math.min(newLeft, unstudied)} new words`, detail: `${unstudied} words in your library haven't been studied yet.`, route: '/flashcards?scope=new', minutes: Math.max(3, Math.min(newLeft, unstudied)) });

  const skills = skillAverages(words).filter((s) => s.attempts > 0);
  if (skills.length >= 2) {
    const weakest = skills.reduce((a, b) => (b.value < a.value ? b : a));
    const r = SKILL_ROUTE[weakest.key];
    items.push({ id: 'skill', icon: '🎯', title: `Train your weakest skill: ${weakest.label}`, detail: `Average ${weakest.value}% across studied words. ${r.name} targets it.`, route: r.route, minutes: 5 });
  }
  const tone = toneAccuracy(profile);
  if (tone.total < 20 || tone.acc < 0.8) items.push({ id: 'tones', icon: '🎵', title: tone.total < 20 ? 'Warm up your tones' : `Tone accuracy is ${Math.round(tone.acc * 100)}%`, detail: 'Five minutes of tone drills makes listening and speaking much easier.', route: '/tones', minutes: 5 });
  const boss = bossStatuses(words, profile).find((b) => b.unlocked && !b.defeated);
  if (boss) items.push({ id: 'boss', icon: boss.boss.emoji, title: `Challenge the ${boss.boss.name}`, detail: 'You have unlocked a boss battle. Test everything you know.', route: `/boss?b=${boss.boss.id}`, minutes: 6 });
  if (items.length < 3) items.push({ id: 'sentence', icon: '🧩', title: 'Build 5 sentences', detail: 'Using words in sentences is the step to real conversation.', route: '/sentence', minutes: 5 });
  if (items.length < 3) items.push({ id: 'speed', icon: '⚡', title: 'Beat your speed record', detail: 'A 60-second challenge to finish strong.', route: '/speed', minutes: 2 });
  return items.slice(0, 5);
}
