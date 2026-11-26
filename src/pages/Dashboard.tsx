import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import {
  BookOpen, Trophy, Sprout, AlertTriangle, CircleDashed, CalendarClock, Zap, Award, Flame, Crown, Target, Clock, ChevronRight, Layers3, Puzzle, Blocks, Headphones, Timer, Swords, Keyboard, Music2, ListChecks, RotateCcw,
} from 'lucide-react';
import { db } from '../lib/db';
import { useApp, navigate } from '../store/app';
import { overview, weekSeries } from '../lib/stats';
import { levelInfo } from '../lib/xp';
import { streaks } from '../lib/progress';
import { studyPlan, bossStatuses } from '../lib/plan';
import { BAND_META } from '../lib/mastery';
import { formatDuration, dayKey } from '../lib/date';
import { AnimatedNumber, Card, ProgressBar, ProgressRing, StatTile } from '../components/ui';
import { DailyQuests } from '../components/Quests';
import type { MasteryBand } from '../types';

const BAND_ROUTE: Record<MasteryBand, string> = {
  mastered: '/practice?scope=band:mastered',
  familiar: '/practice?scope=band:familiar',
  learning: '/practice?scope=band:learning',
  needs: '/practice?scope=struggling',
  notStudied: '/flashcards?scope=new',
};

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? '早上好' : h < 18 ? '下午好' : '晚上好';
}

export default function Dashboard() {
  const { words, profile } = useApp();
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) ?? [];
  const o = useMemo(() => overview(words, profile, attempts), [words, profile, attempts]);
  const lvl = levelInfo(profile.xp);
  const st = streaks(profile.activeDays);
  const week = weekSeries(profile);
  const plan = useMemo(() => studyPlan(words, profile), [words, profile]);
  const todayXp = profile.dailyXp[dayKey()] ?? 0;
  const goal = profile.settings.dailyGoal;
  const nextBoss = bossStatuses(words, profile).find((b) => !b.defeated);
  const isNew = attempts.length === 0;

  const bands: MasteryBand[] = ['mastered', 'familiar', 'learning', 'needs', 'notStudied'];
  const games = [
    { to: '/flashcards', icon: Layers3, title: 'Flashcards', sub: o.due ? `${o.due} words due` : 'Flip, recall, rate', color: 'text-accent' },
    { to: '/matching', icon: Puzzle, title: 'Matching', sub: 'Match & memorize', color: 'text-accent2' },
    { to: '/sentence', icon: Blocks, title: 'Sentence Builder', sub: 'Master Chinese grammar', color: 'text-good' },
    { to: '/listening', icon: Headphones, title: 'Listening', sub: 'Train your ears', color: 'text-[rgb(var(--t1))]' },
    { to: '/typing', icon: Keyboard, title: 'Typing', sub: 'Active recall', color: 'text-accent2' },
    { to: '/tones', icon: Music2, title: 'Pinyin & Tones', sub: 'Hear the difference', color: 'text-[rgb(var(--t3))]' },
    { to: '/multiple', icon: ListChecks, title: 'Multiple Choice', sub: 'Quick recognition', color: 'text-accent' },
    { to: '/speed', icon: Timer, title: 'Speed Challenge', sub: profile.highScores['speed-60'] ? `Best: ${profile.highScores['speed-60']}` : 'Beat your high score', color: 'text-warn' },
    { to: '/boss', icon: Swords, title: 'Boss Battle', sub: nextBoss ? `${nextBoss.unlocked ? 'Fight' : 'Unlock'} the ${nextBoss.boss.name}` : 'All bosses defeated', color: 'text-bad' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="font-han text-sm text-muted">
            {greeting()}
            {profile.settings.name ? `，${profile.settings.name}` : ''}！
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Your Mandarin journey</h1>
        </div>
        <a href="#/review" className="btn-primary">
          <RotateCcw size={16} /> Start daily review
        </a>
      </div>

      {isNew && (
        <Card className="border-accent/40 bg-accent/5 p-5">
          <div className="text-lg font-semibold">Welcome to ChineseQuest 👋</div>
          <p className="mt-1 text-sm text-muted">
            You start at zero XP with {words.length} sample words loaded. Replace them with your school vocabulary in the{' '}
            <a className="text-accent underline" href="#/library">
              Library
            </a>
            , or begin with <a className="text-accent underline" href="#/flashcards?scope=new">flashcards</a>. Every number on this page comes from what you actually study.
          </p>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* mastery overview */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <button onClick={() => navigate('/stats')} className="focus-ring rounded-full" aria-label="Open statistics">
              <ProgressRing value={o.masteredPct / 100} size={150} stroke={14}>
                <div className="text-3xl font-bold">
                  <AnimatedNumber value={o.masteredPct} suffix="%" />
                </div>
                <div className="text-xs text-muted">Mastered</div>
              </ProgressRing>
            </button>
            <div className="w-full flex-1 space-y-1">
              {bands.map((b) => (
                <button key={b} onClick={() => navigate(BAND_ROUTE[b])} className="focus-ring group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-surface2" title={`Practice ${BAND_META[b].label.toLowerCase()} words`}>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: BAND_META[b].color }} />
                  <span className="flex-1 text-left">
                    {BAND_META[b].label} <span className="text-xs text-muted">{BAND_META[b].range}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{o.bands[b]}</span>
                  <ChevronRight size={14} className="text-muted opacity-0 transition group-hover:opacity-100" />
                </button>
              ))}
              <div className="flex items-center justify-between px-2 pt-2 text-xs text-muted">
                <span>{o.total} total vocabulary words</span>
                <span>Average mastery {Math.round(o.avgMastery)}%</span>
              </div>
            </div>
          </div>
        </Card>

        {/* daily goal */}
        <Card className="flex flex-col p-5">
          <div className="flex items-center justify-between">
            <div className="font-semibold">Daily XP goal</div>
            <a href="#/settings" className="text-xs text-muted hover:text-accent">
              {todayXp} / {goal} XP
            </a>
          </div>
          <ProgressBar value={todayXp / goal} height={12} className="mt-3" />
          <div className="mt-2 text-xs text-muted">{todayXp >= goal ? 'Goal reached today. 太棒了!' : `${goal - todayXp} XP to go. Completing it earns a +100 XP bonus.`}</div>
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-surface2 p-3">
            <Flame className="text-warn" />
            <div className="flex-1">
              <div className="text-sm font-semibold">{st.current}-day streak</div>
              <div className="text-xs text-muted">Longest: {st.longest} days</div>
            </div>
          </div>
          <div className="mt-auto pt-4">
            <div className="label mb-2">Level {lvl.level}</div>
            <ProgressBar value={lvl.pct} height={8} />
            <div className="mt-1 text-xs text-muted">
              {lvl.into} / {lvl.need} XP to level {lvl.level + 1}
            </div>
          </div>
        </Card>
      </div>

      {/* stat tiles */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatTile icon={<BookOpen size={18} />} label="Total words" value={<AnimatedNumber value={o.total} />} onClick={() => navigate('/library')} />
        <StatTile icon={<Trophy size={18} />} label="Mastered" value={<AnimatedNumber value={o.bands.mastered} />} onClick={() => navigate(BAND_ROUTE.mastered)} accent="rgb(var(--good))" />
        <StatTile icon={<Sprout size={18} />} label="Learning" value={<AnimatedNumber value={o.bands.learning + o.bands.familiar} />} sub={`${o.bands.familiar} familiar`} onClick={() => navigate('/practice?scope=band:learning')} accent="rgb(var(--accent2))" />
        <StatTile icon={<AlertTriangle size={18} />} label="Struggling" value={<AnimatedNumber value={o.bands.needs} />} onClick={() => navigate(BAND_ROUTE.needs)} accent="rgb(var(--warn))" />
        <StatTile icon={<CircleDashed size={18} />} label="Not studied" value={<AnimatedNumber value={o.bands.notStudied} />} onClick={() => navigate(BAND_ROUTE.notStudied)} />
        <StatTile icon={<CalendarClock size={18} />} label="Due today" value={<AnimatedNumber value={o.due} />} onClick={() => navigate('/review')} accent="rgb(var(--accent))" />
        <StatTile icon={<Zap size={18} />} label="Total XP" value={<AnimatedNumber value={profile.xp} />} onClick={() => navigate('/stats')} accent="rgb(var(--warn))" />
        <StatTile icon={<Award size={18} />} label="Level" value={lvl.level} sub={`${Math.round(lvl.pct * 100)}% to next`} onClick={() => navigate('/achievements')} />
        <StatTile icon={<Flame size={18} />} label="Current streak" value={`${st.current}d`} onClick={() => navigate('/stats')} accent="rgb(var(--warn))" />
        <StatTile icon={<Crown size={18} />} label="Longest streak" value={`${st.longest}d`} onClick={() => navigate('/achievements')} />
        <StatTile icon={<Target size={18} />} label="Accuracy" value={o.attempts ? <AnimatedNumber value={o.accuracy * 100} suffix="%" /> : '–'} sub={`${o.attempts} answers`} onClick={() => navigate('/stats')} accent="rgb(var(--good))" />
        <StatTile icon={<Clock size={18} />} label="Study time" value={formatDuration(o.studySec)} onClick={() => navigate('/stats')} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* study plan */}
        <Card className="p-5 lg:col-span-3">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <div className="font-semibold">Today's study plan</div>
              <div className="text-xs text-muted">Recommended from your reviews, weak words and weakest skills</div>
            </div>
            <span className="chip bg-surface2 text-muted">~{plan.reduce((n, p) => n + p.minutes, 0)} min</span>
          </div>
          <div className="space-y-2">
            {plan.map((p, i) => (
              <button key={p.id} onClick={() => navigate(p.route)} className="focus-ring group flex w-full items-center gap-3 rounded-xl border border-line p-3 text-left transition hover:border-accent/60 hover:bg-surface2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface2 text-lg">{p.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold">
                    <span className="mr-1 text-muted">{i + 1}.</span>
                    {p.title}
                  </div>
                  <div className="truncate text-xs text-muted">{p.detail}</div>
                </div>
                <span className="hidden text-xs text-muted sm:block">{p.minutes} min</span>
                <ChevronRight size={16} className="text-muted transition group-hover:translate-x-0.5 group-hover:text-accent" />
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-1 flex items-center justify-between">
            <div className="font-semibold">Daily quests</div>
            <a href="#/achievements" className="text-xs text-muted hover:text-accent">
              Weekly challenges →
            </a>
          </div>
          <DailyQuests />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="font-semibold">Weekly activity</div>
            <a href="#/stats" className="text-xs text-muted hover:text-accent">
              Full statistics →
            </a>
          </div>
          <div className="relative h-44">
            {week.every((d) => d.xp === 0) && <div className="absolute inset-0 flex items-center justify-center pb-6 text-sm text-muted">No study activity yet this week</div>}
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={week} onClick={() => navigate('/stats')}>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }} />
                <Tooltip cursor={{ fill: 'rgb(var(--surface2))' }} contentStyle={{ background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, color: 'rgb(var(--ink))' }} formatter={(v) => [`${v} XP`, 'XP']} />
                <Bar dataKey="xp" radius={[4, 4, 0, 0]} maxBarSize={44} cursor="pointer">
                  {week.map((d) => (
                    <Cell key={d.day} fill={d.isToday ? 'rgb(var(--accent))' : 'rgb(var(--accent) / 0.45)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <div className="mb-3 font-semibold">This week vs this month</div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="pb-2 font-medium"></th>
                <th className="pb-2 font-medium">Week</th>
                <th className="pb-2 font-medium">Month</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[
                ['XP earned', o.week.xp, o.month.xp],
                ['Study time', formatDuration(o.week.sec), formatDuration(o.month.sec)],
                ['Days studied', o.week.days, o.month.days],
                ['Answers', o.week.answers, o.month.answers],
                ['Accuracy', o.week.answers ? `${Math.round(o.week.acc * 100)}%` : '–', o.month.answers ? `${Math.round(o.month.acc * 100)}%` : '–'],
                ['Words practised', o.week.words, o.month.words],
              ].map(([k, a, b]) => (
                <tr key={k as string} className="border-t border-line/60">
                  <td className="py-1.5 text-muted">{k}</td>
                  <td className="py-1.5 font-semibold">{a}</td>
                  <td className="py-1.5 font-semibold">{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div>
        <div className="mb-3 font-semibold">Choose your game</div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {games.map((g) => (
            <Card key={g.to} onClick={() => navigate(g.to)} className="p-4">
              <g.icon size={20} className={g.color} />
              <div className="mt-2 font-semibold">{g.title}</div>
              <div className="text-xs text-muted">{g.sub}</div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
