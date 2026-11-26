import { useMemo, useState } from 'react';
import { useApp, useScopedWords } from '../store/app';
import { FlashcardSession } from '../components/FlashcardSession';
import { Card, EmptyState, PageHeader } from '../components/ui';
import { ScopePicker } from '../components/ScopePicker';
import { isDue } from '../lib/srs';
import { wordMastery } from '../lib/mastery';
import { startOfDay } from '../lib/date';
import { shuffle } from '../lib/scope';
import { CalendarClock, Sprout, ShieldCheck, Play } from 'lucide-react';
import type { Word } from '../types';

/** Due reviews first (most overdue, weakest), then today's new words, plus a few mastered words for upkeep. */
export function buildReviewQueue(words: Word[], newPerDay: number, now = Date.now()) {
  const due = words.filter((w) => isDue(w.progress.srs, now)).sort((a, b) => a.progress.srs.due - b.progress.srs.due || wordMastery(a) - wordMastery(b));
  const newToday = words.filter((w) => (w.progress.firstStudied ?? 0) >= startOfDay(now)).length;
  const fresh = words.filter((w) => !w.progress.lastStudied).slice(0, Math.max(0, newPerDay - newToday));
  const dueIds = new Set(due.map((w) => w.id));
  const upkeep = shuffle(words.filter((w) => !dueIds.has(w.id) && wordMastery(w) >= 90)).slice(0, Math.max(1, Math.round((due.length + fresh.length) * 0.1)));
  return { due, fresh, upkeep: due.length + fresh.length > 0 ? upkeep : [] };
}

export default function DailyReview() {
  const { words } = useScopedWords();
  const { profile } = useApp();
  const [running, setRunning] = useState<Word[] | null>(null);
  const [round, setRound] = useState(0);
  const q = useMemo(() => buildReviewQueue(words, profile.settings.newPerDay), [words, profile.settings.newPerDay, round]); // eslint-disable-line react-hooks/exhaustive-deps

  if (running) return <FlashcardSession words={running} direction="adaptive" mode="review" label="Daily review" onExit={() => { setRunning(null); setRound((r) => r + 1); }} />;
  const total = q.due.length + q.fresh.length + q.upkeep.length;
  const queue = () => [...q.due, ...shuffle([...q.fresh, ...q.upkeep])];

  return (
    <div>
      <PageHeader title="Daily Review" zh="每日复习" subtitle="Your spaced-repetition session for today. Each card is shown in the direction that trains its weakest skill." right={<ScopePicker />} />
      {total === 0 ? (
        <EmptyState
          icon="🌿"
          title="All caught up!"
          body={words.length ? 'No reviews are due and you have met your new-word limit for today. Come back tomorrow, or keep practising with a game.' : 'Add some words to your library to start reviewing.'}
          action={<a href={words.length ? '#/speed' : '#/library'} className="btn-primary">{words.length ? 'Play a speed round' : 'Open Library'}</a>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-6 lg:col-span-2">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-surface2 p-4">
                <CalendarClock className="text-accent" size={20} />
                <div className="mt-2 text-3xl font-bold">{q.due.length}</div>
                <div className="text-sm text-muted">Due reviews</div>
              </div>
              <div className="rounded-xl bg-surface2 p-4">
                <Sprout className="text-good" size={20} />
                <div className="mt-2 text-3xl font-bold">{q.fresh.length}</div>
                <div className="text-sm text-muted">New words</div>
              </div>
              <div className="rounded-xl bg-surface2 p-4">
                <ShieldCheck className="text-accent2" size={20} />
                <div className="mt-2 text-3xl font-bold">{q.upkeep.length}</div>
                <div className="text-sm text-muted">Mastered upkeep</div>
              </div>
            </div>
            <button className="btn-primary mt-6 w-full !py-3.5 text-base" onClick={() => setRunning(queue())} autoFocus>
              <Play size={18} /> Start review · about {Math.max(1, Math.round(total * 0.35))} min
            </button>
          </Card>
          <Card className="p-5 text-sm text-muted">
            Overdue and weak words come first. New words are limited to {profile.settings.newPerDay} per day (change it in Settings) so reviews never pile up. A few mastered words are mixed in so they stay mastered.
          </Card>
        </div>
      )}
    </div>
  );
}
