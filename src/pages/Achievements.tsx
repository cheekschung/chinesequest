import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, Coins, Lock } from 'lucide-react';
import { db } from '../lib/db';
import { useApp, useRoute } from '../store/app';
import { ACHIEVEMENTS, streaks } from '../lib/progress';
import { buyItem, equipItem } from '../lib/record';
import { SHOP, BOSSES, type ShopKind } from '../data/game';
import { toast } from '../lib/bus';
import { Card, PageHeader, ProgressBar, Segmented, cx } from '../components/ui';
import { DailyQuests, WeeklyChallenges } from '../components/Quests';
import { Avatar } from '../components/Layout';
import { dayFromKey, formatDuration } from '../lib/date';
import { levelInfo } from '../lib/xp';

type Tab = 'achievements' | 'quests' | 'records' | 'shop';

export default function Achievements() {
  const { query } = useRoute();
  const [tab, setTab] = useState<Tab>((query.get('tab') as Tab) || 'achievements');
  const { profile } = useApp();
  const unlocked = Object.keys(profile.achievements).length;
  return (
    <div>
      <PageHeader
        title="Achievements & Rewards"
        zh="成就"
        subtitle={`${unlocked}/${ACHIEVEMENTS.length} achievements · ${profile.coins} coins`}
        right={<Segmented value={tab} onChange={setTab} options={[{ value: 'achievements', label: 'Achievements' }, { value: 'quests', label: 'Quests' }, { value: 'records', label: 'Records' }, { value: 'shop', label: 'Rewards' }]} />}
      />
      {tab === 'achievements' && <AchievementGrid />}
      {tab === 'quests' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <div className="font-semibold">Daily quests</div>
            <div className="mb-2 text-xs text-muted">New quests every day. Claim each for +20 XP and +15 coins.</div>
            <DailyQuests />
          </Card>
          <Card className="p-5">
            <div className="font-semibold">Weekly challenges</div>
            <div className="mb-2 text-xs text-muted">Reset every Monday. Claim each for +100 XP and +60 coins.</div>
            <WeeklyChallenges />
          </Card>
        </div>
      )}
      {tab === 'records' && <Records />}
      {tab === 'shop' && <Shop />}
    </div>
  );
}

function AchievementGrid() {
  const { words, profile } = useApp();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {ACHIEVEMENTS.map((a) => {
        const v = a.value({ words, profile });
        const got = profile.achievements[a.id];
        return (
          <Card key={a.id} className={cx('p-4', got ? 'border-warn/40' : '')}>
            <div className="flex items-start gap-3">
              <div className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-2xl', got ? 'bg-warn/15' : 'bg-surface2 grayscale')}>{a.icon}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold">
                  {a.name} {got && <Check size={14} className="text-good" />}
                </div>
                <div className="text-sm text-muted">{a.desc}</div>
                <div className="mt-2 flex items-center gap-2">
                  <ProgressBar value={v / a.target} height={6} color={got ? 'rgb(var(--warn))' : undefined} />
                  <span className="shrink-0 text-xs tabular-nums text-muted">
                    {Math.min(v, a.target).toLocaleString()}
                    {a.unit ?? ''}/{a.target.toLocaleString()}
                    {a.unit ?? ''}
                  </span>
                </div>
                {got && <div className="mt-1 text-[11px] text-muted">Unlocked {new Date(got).toLocaleDateString()}</div>}
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

function Records() {
  const { profile, words } = useApp();
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? [];
  const attempts = useLiveQuery(() => db.attempts.toArray(), []) ?? [];
  const st = streaks(profile.activeDays);
  const bestDay = Object.entries(profile.dailyXp).sort((a, b) => b[1] - a[1])[0];
  const longestDay = Object.entries(profile.studySeconds).sort((a, b) => b[1] - a[1])[0];
  const wordsPerDay = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const a of attempts) if (a.wordId) (m.get(a.day) ?? m.set(a.day, new Set()).get(a.day)!).add(a.wordId);
    return [...m.entries()].sort((a, b) => b[1].size - a[1].size)[0];
  }, [attempts]);
  const fmt = (k?: string) => (k ? new Date(dayFromKey(k)).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');
  const rows: [string, string, string?][] = [
    ['Level', String(levelInfo(profile.xp).level), `${profile.xp.toLocaleString()} XP total`],
    ['Longest streak', `${st.longest} days`, `current: ${st.current}`],
    ['Best XP day', bestDay ? `${bestDay[1]} XP` : '–', fmt(bestDay?.[0])],
    ['Longest study day', longestDay ? formatDuration(longestDay[1]) : '–', fmt(longestDay?.[0])],
    ['Most words in a day', wordsPerDay ? String(wordsPerDay[1].size) : '–', fmt(wordsPerDay?.[0])],
    ['Best combo', String(profile.bestCombo)],
    ['Perfect rounds', String(profile.counters.perfectRounds)],
    ['Sentences built', String(profile.counters.sentencesCorrect)],
    ['Bosses defeated', `${Object.keys(profile.bossesDefeated).length}/${BOSSES.length}`],
    ['Speed 30 s / 60 s / 120 s', ['30', '60', '120'].map((m) => profile.highScores[`speed-${m}`] ?? '–').join(' / ')],
    ['Speed survival', String(profile.highScores['speed-survival'] ?? '–')],
    ['Most correct in 60 s', String(profile.highScores['speed-60-correct'] ?? '–')],
    ['Words mastered', String(words.filter((w) => w.progress.masteredAt).length)],
    ['Games played', String(sessions.length)],
  ];
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">
        <tbody>
          {rows.map(([k, v, sub]) => (
            <tr key={k} className="border-b border-line/60 last:border-0">
              <td className="px-5 py-3 text-muted">{k}</td>
              <td className="px-5 py-3 text-right font-semibold tabular-nums">{v}</td>
              <td className="hidden px-5 py-3 text-right text-xs text-muted sm:table-cell">{sub}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function Shop() {
  const { profile } = useApp();
  const [kind, setKind] = useState<ShopKind>('theme');
  const items = SHOP.filter((i) => i.kind === kind);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Avatar size={48} />
        <div className="flex-1">
          <div className="font-semibold">Your look</div>
          <div className="text-sm text-muted">Coins come from XP (1 per 10 XP), achievements, quests and bosses. Cosmetics never affect learning.</div>
        </div>
        <span className="chip bg-warn/15 text-base text-warn">
          <Coins size={16} /> {profile.coins}
        </span>
      </div>
      <Segmented value={kind} onChange={setKind} options={[{ value: 'theme', label: 'Themes' }, { value: 'avatar', label: 'Avatars' }, { value: 'frame', label: 'Profile frames' }, { value: 'effect', label: 'Celebrations' }]} />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((it) => {
          const owned = profile.owned.includes(it.id);
          const equipped = profile.equipped[it.kind] === it.value;
          return (
            <Card key={it.id} className={cx('flex flex-col items-center p-4 text-center', equipped && 'border-accent')}>
              <div className="flex h-16 items-center justify-center">
                {it.kind === 'theme' && (
                  <div className="flex gap-1">
                    {it.preview!.map((c) => (
                      <span key={c} className="h-10 w-10 rounded-full" style={{ background: c }} />
                    ))}
                  </div>
                )}
                {it.kind === 'avatar' && <span className="text-5xl">{it.value}</span>}
                {it.kind === 'frame' && <span className={cx('flex h-12 w-12 items-center justify-center rounded-full bg-surface2 text-2xl', it.value !== 'none' && `frame-${it.value}`)}>{profile.equipped.avatar}</span>}
                {it.kind === 'effect' && <span className="text-4xl">{{ classic: '🎉', lunar: '🧧', jade: '💚', stars: '⭐' }[it.value]}</span>}
              </div>
              <div className="mt-2 text-sm font-semibold">{it.name}</div>
              {it.bossOnly && !owned && <div className="text-[11px] text-muted">Boss reward</div>}
              <div className="mt-3 w-full">
                {equipped ? (
                  <span className="chip w-full justify-center bg-accent/15 text-accent">
                    <Check size={12} /> Equipped
                  </span>
                ) : owned ? (
                  <button className="btn-ghost w-full !py-1.5 text-xs" onClick={() => equipItem(it.id)}>
                    Equip
                  </button>
                ) : it.bossOnly ? (
                  <span className="chip w-full justify-center bg-surface2 text-muted">
                    <Lock size={12} /> Locked
                  </span>
                ) : (
                  <button
                    className="btn-primary w-full !py-1.5 text-xs"
                    disabled={profile.coins < it.price}
                    onClick={async () => {
                      const err = await buyItem(it.id);
                      if (err) toast(err, 'bad');
                      else {
                        await equipItem(it.id);
                        toast(`Unlocked ${it.name}!`, 'good');
                      }
                    }}
                  >
                    <Coins size={12} /> {it.price}
                  </button>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
