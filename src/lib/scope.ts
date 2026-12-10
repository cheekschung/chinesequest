// Word scopes: which words a game or practice session uses.
import { posList } from './pos';
import type { SkillKey, VocabSet, Word } from '../types';
import { bandOf, wordMastery, BAND_META } from './mastery';
import { isDue } from './srs';
import type { MasteryBand } from '../types';
import { SKILLS } from '../types';

export function filterWords(words: Word[], sets: VocabSet[], scope: string, now = Date.now()): Word[] {
  if (!scope || scope === 'all') return words;
  const [kind, ...rest] = scope.split(':');
  const arg = rest.join(':');
  switch (kind) {
    case 'set': {
      const s = sets.find((x) => x.id === arg);
      if (!s) return [];
      const ids = new Set(s.wordIds);
      return words.filter((w) => ids.has(w.id));
    }
    case 'lesson':
      return words.filter((w) => (w.lesson ?? '') === arg);
    case 'topic':
      return words.filter((w) => (w.topic ?? '') === arg);
    case 'hsk':
      return words.filter((w) => String(w.hsk ?? '') === arg);
    case 'pos':
      return words.filter((w) => posList(w).some((p) => p.toLowerCase() === arg.toLowerCase()));
    case 'fav':
      return words.filter((w) => w.favorite);
    case 'band':
      return words.filter((w) => bandOf(wordMastery(w)) === arg);
    case 'due':
      return words.filter((w) => isDue(w.progress.srs, now));
    case 'new':
      return words.filter((w) => !w.progress.lastStudied);
    case 'struggling':
      return words
        .filter((w) => w.progress.lastStudied && bandOf(wordMastery(w)) === 'needs')
        .sort((a, b) => wordMastery(a) - wordMastery(b));
    case 'missed':
      return words
        .filter((w) => w.progress.incorrect > 0)
        .sort((a, b) => b.progress.incorrect - a.progress.incorrect || a.progress.correct - b.progress.correct)
        .slice(0, 20);
    case 'skill': {
      const k = arg as SkillKey;
      return words
        .filter((w) => w.progress.lastStudied)
        .sort((a, b) => a.progress.skills[k].score - b.progress.skills[k].score)
        .slice(0, 20);
    }
    case 'word':
      return words.filter((w) => w.id === arg);
    case 'ids': {
      const ids = new Set(arg.split(','));
      return words.filter((w) => ids.has(w.id));
    }
  }
  return words;
}

export function scopeLabel(scope: string, sets: VocabSet[]): string {
  if (!scope || scope === 'all') return 'All words';
  const [kind, ...rest] = scope.split(':');
  const arg = rest.join(':');
  switch (kind) {
    case 'set':
      return sets.find((s) => s.id === arg)?.name ?? 'Missing set';
    case 'lesson':
      return `Lesson: ${arg}`;
    case 'topic':
      return `Topic: ${arg}`;
    case 'hsk':
      return `HSK ${arg}`;
    case 'pos':
      return `${arg}s`;
    case 'fav':
      return 'Favorites';
    case 'band':
      return BAND_META[arg as MasteryBand]?.label ?? arg;
    case 'due':
      return 'Due for review';
    case 'new':
      return 'New words';
    case 'struggling':
      return 'Struggling words';
    case 'missed':
      return 'Most missed words';
    case 'skill':
      return `Weakest in ${SKILLS.find((s) => s.key === arg)?.label ?? arg}`;
    case 'word':
      return 'Single word';
    case 'ids':
      return 'Selected words';
  }
  return scope;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sample<T>(arr: T[], n: number): T[] {
  return shuffle(arr).slice(0, n);
}
