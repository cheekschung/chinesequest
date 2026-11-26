import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Gift } from 'lucide-react';
import { db } from '../lib/db';
import { useApp, navigate } from '../store/app';
import { dailyQuests, dailyQuestProgress, WEEKLY, weeklyProgress, DAILY_REWARD, WEEKLY_REWARD, type QuestDef } from '../lib/progress';
import { claimQuest } from '../lib/record';
import { dayKey, weekDays, weekKey } from '../lib/date';
import { ProgressBar, cx } from './ui';

function QuestRow({ q, value, claimKey, weekly, claimed }: { q: QuestDef; value: number; claimKey: string; weekly: boolean; claimed: boolean }) {
  const done = value >= q.target;
  const reward = weekly ? WEEKLY_REWARD : DAILY_REWARD;
  return (
    <div className="flex items-center gap-3 py-2">
      <span className="text-xl" aria-hidden>
        {q.icon}
      </span>
      <div className="min-w-0 flex-1">
        <button className="focus-ring block truncate text-left text-sm font-medium hover:text-accent" onClick={() => navigate(q.route)}>
          {q.text}
        </button>
        <div className="mt-1 flex items-center gap-2">
          <ProgressBar value={value / q.target} height={6} color={done ? 'rgb(var(--good))' : undefined} />
          <span className="w-16 shrink-0 text-right text-xs tabular-nums text-muted">
            {Math.min(value, q.target)}/{q.target}
          </span>
        </div>
      </div>
      {claimed ? (
        <span className="chip bg-good/15 text-good">
          <Check size={12} /> Done
        </span>
      ) : (
        <button className={cx('btn !px-2.5 !py-1.5 text-xs', done ? 'btn-primary' : 'bg-surface2 text-muted')} disabled={!done} onClick={() => claimQuest(claimKey, weekly)} title={`+${reward.xp} XP, +${reward.coins} coins`}>
          <Gift size={12} /> {done ? 'Claim' : `+${reward.xp}`}
        </button>
      )}
    </div>
  );
}

export function DailyQuests() {
  const { words, profile } = useApp();
  const today = dayKey();
  const attempts = useLiveQuery(() => db.attempts.where('day').equals(today).toArray(), [today]) ?? [];
  const sessions = useLiveQuery(() => db.sessions.where('day').equals(today).toArray(), [today]) ?? [];
  const data = { attempts, sessions, words, profile };
  return (
    <div className="divide-y divide-line/60">
      {dailyQuests(today).map((q) => (
        <QuestRow key={q.id} q={q} value={dailyQuestProgress(q, data, today)} claimKey={`${today}:${q.id}`} weekly={false} claimed={!!profile.questsDone[`${today}:${q.id}`]} />
      ))}
    </div>
  );
}

export function WeeklyChallenges() {
  const { words, profile } = useApp();
  const days = weekDays();
  const wk = weekKey();
  const attempts = useLiveQuery(() => db.attempts.where('day').anyOf(days).toArray(), [wk]) ?? [];
  const sessions = useLiveQuery(() => db.sessions.where('day').anyOf(days).toArray(), [wk]) ?? [];
  const data = { attempts, sessions, words, profile };
  return (
    <div className="divide-y divide-line/60">
      {WEEKLY.map((q) => (
        <QuestRow key={q.id} q={q} value={weeklyProgress(q, data)} claimKey={`${wk}:${q.id}`} weekly claimed={!!profile.questsDone[`${wk}:${q.id}`]} />
      ))}
    </div>
  );
}
