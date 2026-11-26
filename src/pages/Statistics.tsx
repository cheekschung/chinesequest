import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area, LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Legend } from 'recharts';
import { ChevronRight } from 'lucide-react';
import { db } from '../lib/db';
import { useApp, navigate } from '../store/app';
import { accuracyByMode, accuracyByWordField, dailySeries, heatmap, mostMissed, retention, skillAverages, toneBreakdown, MODE_ROUTE } from '../lib/stats';
import { formatDuration, dayFromKey, dayKey, addDays, startOfDay, weekKey } from '../lib/date';
import { streaks } from '../lib/progress';
import { wordMastery, BAND_META } from '../lib/mastery';
import { Card, PageHeader, ProgressBar, Segmented, cx } from '../components/ui';
import { Hanzi, Pinyin } from '../components/Hanzi';
import type { GameMode } from '../types';

const tip = { background: 'rgb(var(--surface))', border: '1px solid rgb(var(--line))', borderRadius: 12, color: 'rgb(var(--ink))', fontSize: 12 };
const axis = { fill: 'rgb(var(--muted))', fontSize: 11 };

function Section({ title, sub, children, className, right }: { title: string; sub?: string; children: React.ReactNode; className?: string; right?: React.ReactNode }) {
  return (
    <Card className={cx('p-5', className)}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <div className="font-semibold">{title}</div>
          {sub && <div className="text-xs text-muted">{sub}</div>}
        </div>
        {right}
      </div>
      {children}
    </Card>
  );
}

function NoData({ text = 'No activity yet in this range.' }: { text?: string }) {
  return <div className="flex h-40 items-center justify-center text-sm text-muted">{text}</div>;
}

/** Clickable accuracy rows: each opens targeted practice for that category. */
function AccuracyList({ rows, onPick, empty }: { rows: { key: string; label: string; acc: number; total: number }[]; onPick: (k: string) => void; empty?: string }) {
  if (!rows.length) return <NoData text={empty} />;
  const weakest = rows.filter((r) => r.total >= 5).sort((a, b) => a.acc - b.acc)[0]?.key;
  return (
    <div className="space-y-1">
      {rows.map((r) => (
        <button key={r.key} onClick={() => onPick(r.key)} className="focus-ring group flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-surface2" title="Practise this">
          <span className="w-32 shrink-0 truncate text-sm">
            {r.label}
            {r.key === weakest && <span className="ml-1 chip bg-warn/15 !px-1.5 !py-0 text-[10px] text-warn">weakest</span>}
          </span>
          <ProgressBar value={r.acc / 100} height={8} animated={false} color={r.acc >= 85 ? 'rgb(var(--good))' : r.acc >= 65 ? 'rgb(var(--accent))' : 'rgb(var(--warn))'} />
          <span className="w-20 shrink-0 text-right text-xs tabular-nums text-muted">
            {r.acc}% · {r.total}
          </span>
          <ChevronRight size={14} className="shrink-0 text-muted opacity-0 group-hover:opacity-100" />
        </button>
      ))}
    </div>
  );
}

export default function Statistics() {
  const { profile, words } = useApp();
  const [range, setRange] = useState<'7' | '30' | '90'>('30');
  const n = Number(range);
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) ?? [];
  const snapshots = useLiveQuery(() => db.snapshots.orderBy('day').toArray(), []) ?? [];
  const [selDay, setSelDay] = useState<string | null>(null);

  const since = startOfDay(addDays(Date.now(), -(n - 1)));
  const inRange = useMemo(() => attempts.filter((a) => a.ts >= since), [attempts, since]);
  const daily = useMemo(() => dailySeries(profile, attempts, n), [profile, attempts, n]);
  const byMode = useMemo(() => accuracyByMode(inRange).sort((a, b) => b.total - a.total), [inRange]);
  const byTopic = useMemo(() => accuracyByWordField(inRange, words, 'topic'), [inRange, words]);
  const byPos = useMemo(() => accuracyByWordField(inRange, words, 'pos'), [inRange, words]);
  const tones = toneBreakdown(profile);
  const skills = skillAverages(words);
  const missed = mostMissed(words, 10);
  const ret = retention(inRange);
  const heat = heatmap(profile, 26);
  const st = streaks(profile.activeDays);
  const snaps = snapshots.filter((s) => dayFromKey(s.day) >= since).map((s) => ({ ...s, label: new Date(dayFromKey(s.day)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), learned: s.total - s.notStudied }));
  const weeks = useMemo(() => {
    const m = new Map<string, { xp: number; sec: number }>();
    for (let i = 11; i >= 0; i--) m.set(weekKey(addDays(Date.now(), -i * 7)), { xp: 0, sec: 0 });
    for (const [k, v] of Object.entries(profile.dailyXp)) {
      const wk = weekKey(dayFromKey(k));
      if (m.has(wk)) m.get(wk)!.xp += v;
    }
    for (const [k, v] of Object.entries(profile.studySeconds)) {
      const wk = weekKey(dayFromKey(k));
      if (m.has(wk)) m.get(wk)!.sec += v;
    }
    return [...m.entries()].map(([k, v]) => ({ week: new Date(dayFromKey(k.slice(1))).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), xp: v.xp, min: Math.round(v.sec / 60) }));
  }, [profile]);

  const totals = {
    xp: daily.reduce((s, d) => s + d.xp, 0),
    min: daily.reduce((s, d) => s + d.min, 0),
    answers: inRange.length,
    acc: inRange.length ? Math.round((inRange.filter((a) => a.correct).length / inRange.length) * 100) : null,
  };
  const studiedSkills = skills.filter((s) => s.attempts > 0);
  const strongest = studiedSkills.length ? studiedSkills.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  const weakestSkill = studiedSkills.length ? studiedSkills.reduce((a, b) => (b.value < a.value ? b : a)) : null;
  const maxHeat = Math.max(1, ...heat.flat().map((c) => c.xp));
  const sel = selDay ? { day: selDay, xp: profile.dailyXp[selDay] ?? 0, sec: profile.studySeconds[selDay] ?? 0, at: attempts.filter((a) => a.day === selDay) } : null;

  return (
    <div className="space-y-4">
      <PageHeader title="Statistics" zh="统计" subtitle="Everything here is calculated from your real study history." right={<Segmented value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }]} />} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['XP earned', totals.xp.toLocaleString()],
          ['Study time', formatDuration(totals.min * 60)],
          ['Answers', totals.answers.toLocaleString()],
          ['Accuracy', totals.acc === null ? '–' : `${totals.acc}%`],
          ['Review retention', ret.total ? `${Math.round(ret.rate * 100)}%` : '–'],
          ['Streak', `${st.current}d (best ${st.longest})`],
        ].map(([k, v]) => (
          <Card key={k} className="p-4">
            <div className="text-xl font-bold tabular-nums">{v}</div>
            <div className="text-xs text-muted">{k}</div>
          </Card>
        ))}
      </div>

      <Section title="Study calendar" sub="Last 26 weeks. Darker = more XP. Click a day for details.">
        <div className="scrollbar-thin overflow-x-auto pb-1">
          <div className="flex gap-[3px]">
            <div className="mr-1 flex flex-col justify-between py-0.5 text-[10px] text-muted">
              <span>Mon</span>
              <span>Thu</span>
              <span>Sun</span>
            </div>
            {heat.map((col, ci) => (
              <div key={ci} className="flex flex-col gap-[3px]">
                {col.map((c) => {
                  const lvl = c.xp === 0 ? (c.count > 0 ? 0.12 : 0) : 0.25 + 0.75 * (c.xp / maxHeat);
                  return (
                    <button
                      key={c.day}
                      disabled={c.future}
                      onClick={() => setSelDay(c.day === selDay ? null : c.day)}
                      title={`${c.day}: ${c.xp} XP, ${c.count} answers`}
                      aria-label={`${c.day}: ${c.xp} XP`}
                      className={cx('focus-ring h-3.5 w-3.5 rounded-[3px] sm:h-4 sm:w-4', c.future && 'opacity-0', c.day === selDay && 'ring-2 ring-ink', c.day === dayKey() && 'outline outline-1 outline-accent')}
                      style={{ background: lvl ? `rgb(var(--accent) / ${lvl})` : 'rgb(var(--surface2))' }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-2 flex items-center gap-1 text-[10px] text-muted">
          Less {[0, 0.25, 0.5, 0.75, 1].map((l) => <span key={l} className="h-3 w-3 rounded-[3px]" style={{ background: l ? `rgb(var(--accent) / ${l})` : 'rgb(var(--surface2))' }} />)} More
        </div>
        {sel && (
          <div className="mt-3 rounded-xl bg-surface2 p-3 text-sm">
            <b>{new Date(dayFromKey(sel.day)).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</b>: {sel.xp} XP · {formatDuration(sel.sec)} · {sel.at.length} answers
            {sel.at.length > 0 && ` · ${Math.round((sel.at.filter((a) => a.correct).length / sel.at.length) * 100)}% correct · ${new Set(sel.at.map((a) => a.wordId).filter(Boolean)).size} words`}
          </div>
        )}
      </Section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Vocabulary mastery over time" sub="Words in each mastery level, from daily snapshots">
          {snaps.length < 1 ? (
            <NoData />
          ) : (
            <div className="h-56">
              <ResponsiveContainer>
                <AreaChart data={snaps}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 4" />
                  <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
                  <YAxis tick={axis} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
                  <Tooltip contentStyle={tip} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {(['mastered', 'familiar', 'learning', 'needs'] as const).map((b) => (
                    <Area key={b} type="monotone" dataKey={b} name={BAND_META[b].label} stackId="1" stroke={BAND_META[b].color} fill={BAND_META[b].color} fillOpacity={0.55} strokeWidth={2} />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section title="Vocabulary growth" sub="Words in your library vs words you have started learning">
          {snaps.length < 1 ? (
            <NoData />
          ) : (
            <div className="h-56">
              <ResponsiveContainer>
                <LineChart data={snaps}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 4" />
                  <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} />
                  <YAxis tick={axis} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
                  <Tooltip contentStyle={tip} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="total" name="In library" stroke="rgb(var(--muted))" strokeWidth={2} dot={snaps.length < 3 ? { r: 4 } : false} />
                  <Line type="monotone" dataKey="learned" name="Started learning" stroke="rgb(var(--accent))" strokeWidth={2} dot={snaps.length < 3 ? { r: 4 } : false} />
                  <Line type="monotone" dataKey="mastered" name="Mastered" stroke="rgb(var(--good))" strokeWidth={2} dot={snaps.length < 3 ? { r: 4 } : false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section title="Daily XP">
          {totals.xp === 0 ? (
            <NoData />
          ) : (
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={daily}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 4" />
                  <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
                  <YAxis tick={axis} axisLine={false} tickLine={false} width={36} />
                  <Tooltip contentStyle={tip} cursor={{ fill: 'rgb(var(--surface2))' }} formatter={(v) => [`${v} XP`, 'XP']} />
                  <Bar dataKey="xp" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section title="Study time by day" sub="Minutes of active study">
          {totals.min === 0 ? (
            <NoData />
          ) : (
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={daily}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 4" />
                  <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={16} />
                  <YAxis tick={axis} axisLine={false} tickLine={false} width={36} />
                  <Tooltip contentStyle={tip} cursor={{ fill: 'rgb(var(--surface2))' }} formatter={(v) => [`${v} min`, 'Study time']} />
                  <Bar dataKey="min" fill="rgb(var(--accent2))" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section title="Weekly study activity" sub="XP per week, last 12 weeks">
          {weeks.every((w) => w.xp === 0) ? (
            <NoData />
          ) : (
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={weeks}>
                  <CartesianGrid vertical={false} stroke="rgb(var(--line))" strokeDasharray="3 4" />
                  <XAxis dataKey="week" tick={axis} axisLine={false} tickLine={false} />
                  <YAxis tick={axis} axisLine={false} tickLine={false} width={36} />
                  <Tooltip contentStyle={tip} cursor={{ fill: 'rgb(var(--surface2))' }} formatter={(v, _n, item) => [`${v} XP · ${(item?.payload as { min: number }).min} min`, 'Week']} />
                  <Bar dataKey="xp" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Section>
        <Section title="Strongest and weakest skills" sub="Average skill score across studied words. Click a skill to practise it.">
          {!studiedSkills.length ? (
            <NoData text="Study a few words to see your skill profile." />
          ) : (
            <div className="grid items-center gap-3 sm:grid-cols-2">
              <div className="h-52">
                <ResponsiveContainer>
                  <RadarChart data={skills.map((s) => ({ ...s, short: { recognition: 'Reading', meaning: 'Meaning', recall: 'Recall', pinyin: 'Tones', listening: 'Listening', sentence: 'Usage' }[s.key] }))} outerRadius="62%" margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                    <PolarGrid stroke="rgb(var(--line))" />
                    <PolarAngleAxis dataKey="short" tick={axis} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                    <Tooltip contentStyle={tip} formatter={(v) => [`${v}%`, 'Average']} />
                    <Radar dataKey="value" stroke="rgb(var(--accent))" fill="rgb(var(--accent))" fillOpacity={0.3} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1">
                {skills.map((s) => (
                  <button key={s.key} onClick={() => navigate(`/practice?scope=skill:${s.key}`)} className="focus-ring flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-sm hover:bg-surface2">
                    <span>
                      {s.label}
                      {strongest?.key === s.key && <span className="ml-1 chip bg-good/15 !py-0 text-[10px] text-good">strongest</span>}
                      {weakestSkill?.key === s.key && <span className="ml-1 chip bg-warn/15 !py-0 text-[10px] text-warn">weakest</span>}
                    </span>
                    <span className="tabular-nums text-muted">{s.value}%</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Section>
        <Section title="Accuracy by game mode" sub="Click a mode to play it">
          <AccuracyList rows={byMode.map((r) => ({ key: r.key, label: r.label, acc: r.acc, total: r.total }))} onPick={(k) => navigate(MODE_ROUTE[k as GameMode])} />
        </Section>
        <Section title="Accuracy by category" sub="Click a weak category for targeted practice">
          <AccuracyList rows={byTopic.map((r) => ({ key: r.key, label: r.key, acc: r.acc, total: r.total }))} onPick={(k) => navigate(k === 'Other' ? '/practice?scope=missed' : `/practice?scope=topic:${encodeURIComponent(k)}`)} />
        </Section>
        <Section title="Accuracy by tone" sub="From tone drills · tracked separately from vocabulary">
          <AccuracyList rows={tones.filter((t) => t.total > 0).map((t) => ({ key: String(t.tone), label: t.label, acc: t.acc, total: t.total }))} onPick={(k) => navigate(`/tones?tone=${k}`)} empty="No tone drills yet." />
        </Section>
        <Section title="Accuracy by part of speech">
          <AccuracyList rows={byPos.map((r) => ({ key: r.key, label: r.key, acc: r.acc, total: r.total }))} onPick={(k) => navigate(k === 'Other' ? '/practice?scope=missed' : `/practice?scope=pos:${encodeURIComponent(k)}`)} />
        </Section>
        <Section title="Most frequently missed words" right={missed.length > 0 && <button className="btn-ghost !py-1 text-xs" onClick={() => navigate('/practice?scope=missed')}>Practise all</button>}>
          {!missed.length ? (
            <NoData text="No missed words yet." />
          ) : (
            <div className="divide-y divide-line/60">
              {missed.map((w) => (
                <button key={w.id} onClick={() => navigate(`/practice?scope=word:${w.id}`)} className="focus-ring flex w-full items-center gap-3 px-1 py-2 text-left hover:bg-surface2">
                  <Hanzi text={w.hanzi} size="sm" className="!text-2xl" />
                  <span className="min-w-0 flex-1">
                    <Pinyin text={w.pinyin} className="text-sm" force /> <span className="truncate text-sm text-muted">{w.definition}</span>
                  </span>
                  <span className="text-xs tabular-nums text-bad">✗ {w.progress.incorrect}</span>
                  <span className="w-10 text-right text-xs tabular-nums text-muted">{wordMastery(w)}%</span>
                </button>
              ))}
            </div>
          )}
        </Section>
        <Section title="Review retention rate" sub="Share of scheduled reviews you remembered">
          {!ret.total ? (
            <NoData text="Retention appears once words come due for review." />
          ) : (
            <div className="flex items-center gap-6 py-4">
              <div className="text-5xl font-bold tabular-nums">{Math.round(ret.rate * 100)}%</div>
              <div className="text-sm text-muted">
                {ret.total} due reviews in this range. 80–90% is the healthy zone for spaced repetition: lower means intervals are too long (use Hard more), higher means you could learn more new words per day.
              </div>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
