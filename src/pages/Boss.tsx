import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Check, Swords, Heart, Timer, X, Gift } from 'lucide-react';
import { useApp, useAudioReady, useRoute, useScopedWords, navigate } from '../store/app';
import { Card, PageHeader, ProgressBar, cx, useInterval } from '../components/ui';
import { ScopePicker } from '../components/ScopePicker';
import { NoAudioNotice } from '../components/Hanzi';
import { QuestionView, type QResult } from '../components/QuestionView';
import { ComboBadge, recordQuestion } from '../components/QuizRunner';
import { bossStatuses, type BossStatus } from '../lib/plan';
import { buildQuestion, prioritized, pickSentence, KIND_META, type Question, type QKind } from '../lib/questions';
import { recordBossWin, saveSession } from '../lib/record';
import { sfx } from '../lib/sfx';
import { toast } from '../lib/bus';
import { celebrate } from '../components/FxLayer';
import { SHOP, type BossDef } from '../data/game';
import type { Word } from '../types';

export default function Boss() {
  const { words: all, profile } = useApp();
  const { words } = useScopedWords();
  const { query } = useRoute();
  const statuses = useMemo(() => bossStatuses(all, profile), [all, profile]);
  const [fight, setFight] = useState<{ boss: BossDef; pool: Word[]; id: number } | null>(() => {
    const id = query.get('b');
    const st = statuses.find((s) => s.boss.id === id);
    return st?.unlocked ? { boss: st.boss, pool: words.length >= 8 ? words : all, id: Date.now() } : null;
  });

  if (fight) return <Battle key={fight.id} boss={fight.boss} pool={fight.pool} onExit={() => setFight(null)} />;
  return (
    <div>
      <PageHeader title="Boss Battles" zh="挑战首领" subtitle="Correct answers damage the boss; mistakes hurt you. Bosses unlock as you genuinely improve." right={<ScopePicker />} />
      <NoAudioNotice />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {statuses.map((s) => (
          <BossCard key={s.boss.id} s={s} onFight={() => setFight({ boss: s.boss, pool: words.length >= 8 ? words : all, id: Date.now() })} />
        ))}
      </div>
    </div>
  );
}

function BossCard({ s, onFight }: { s: BossStatus; onFight: () => void }) {
  const reward = SHOP.find((i) => i.id === s.boss.reward);
  return (
    <Card className={cx('relative overflow-hidden p-5', !s.unlocked && 'opacity-80')}>
      <div className="absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-20 blur-2xl" style={{ background: s.boss.color }} />
      <div className="flex items-center gap-3">
        <div className={cx('flex h-16 w-16 items-center justify-center rounded-2xl text-4xl', !s.unlocked && 'grayscale')} style={{ background: `${s.boss.color}22` }}>
          {s.boss.emoji}
        </div>
        <div>
          <div className="text-lg font-bold">{s.boss.name}</div>
          <div className="font-han text-sm text-muted">{s.boss.zh}</div>
        </div>
        {s.defeated && (
          <span className="ml-auto chip bg-good/15 text-good">
            <Check size={12} /> Defeated
          </span>
        )}
      </div>
      <div className="mt-3 text-xs text-muted">
        HP {s.boss.hp} · {s.boss.timePerQ ? `${s.boss.timePerQ}s per question` : 'untimed'} · {[...new Set(s.boss.kinds.map((k) => KIND_META[k].label))].slice(0, 3).join(', ')}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {s.requirements.map((r) => (
          <li key={r.text} className={cx('flex items-center gap-2', r.done ? 'text-good' : 'text-muted')}>
            {r.done ? <Check size={14} /> : <Lock size={14} />} {r.text} {!r.done && r.progress && <span className="ml-auto text-xs tabular-nums">{r.progress}</span>}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center gap-2 text-xs text-muted">
        <Gift size={14} /> +200 XP · +{s.boss.coins} coins · {reward?.name} {reward?.kind}
      </div>
      <button className={cx('mt-4 w-full', s.unlocked ? 'btn-primary' : 'btn-ghost')} disabled={!s.unlocked} onClick={onFight}>
        {s.unlocked ? (
          <>
            <Swords size={16} /> {s.defeated ? 'Rematch' : 'Fight!'}
          </>
        ) : (
          <>
            <Lock size={16} /> Locked
          </>
        )}
      </button>
    </Card>
  );
}

const PLAYER_HP = 100;

function Battle({ boss, pool, onExit }: { boss: BossDef; pool: Word[]; onExit: () => void }) {
  const { words: all, profile } = useApp();
  const audioOk = useAudioReady();
  const [bossHp, setBossHp] = useState(boss.hp);
  const [hp, setHp] = useState(PLAYER_HP);
  const [combo, setCombo] = useState(0);
  const [q, setQ] = useState<Question | null>(null);
  const [answered, setAnswered] = useState(false);
  const [timeLeft, setTimeLeft] = useState(boss.timePerQ);
  const [hit, setHit] = useState<null | { who: 'boss' | 'player'; n: number; id: number }>(null);
  const [result, setResult] = useState<null | { won: boolean; reward?: Awaited<ReturnType<typeof recordBossWin>> }>(null);
  const order = useRef<Word[]>(prioritized(pool, pool.length));
  const cursor = useRef(0);
  const usedSentences = useRef(new Set<string>());
  const start = useRef(Date.now());
  const tally = useRef({ c: 0, t: 0, xp: 0 });

  const kinds = boss.kinds.filter((k) => audioOk || !KIND_META[k].audio);

  const next = () => {
    if (result) return;
    for (let i = 0; i < 25; i++) {
      const k: QKind = kinds[Math.floor(Math.random() * kinds.length)];
      let nq: Question | null;
      if (k === 'sentence_order' || k === 'listen_sentence') {
        const s = pickSentence(order.current.slice(0, 30), 5, usedSentences.current);
        if (s) usedSentences.current.add(s.id);
        nq = s ? buildQuestion(k, undefined, all, s) : null;
      } else {
        const w = order.current[cursor.current++ % order.current.length];
        nq = buildQuestion(k, w, all.length >= 4 ? all : pool);
      }
      if (nq) {
        setQ(nq);
        setAnswered(false);
        setTimeLeft(boss.timePerQ);
        return;
      }
    }
  };
  useEffect(next, []); // eslint-disable-line react-hooks/exhaustive-deps

  useInterval(() => setTimeLeft((t) => Math.max(0, t - 0.1)), boss.timePerQ && !answered && !result ? 100 : null);
  useEffect(() => {
    if (boss.timePerQ && timeLeft <= 0 && !answered && q && !result) void onAnswer({ correct: false, hintUsed: false }, true);
  }, [timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const end = async (won: boolean) => {
    await saveSession({ mode: 'boss', start: start.current, correct: tally.current.c, total: tally.current.t, xp: tally.current.xp, score: won ? 1 : 0, label: boss.name });
    if (won) {
      const reward = await recordBossWin(boss.id);
      celebrate(profile.equipped.effect, profile.settings.reduceMotion, true);
      sfx('level');
      setResult({ won, reward });
    } else setResult({ won });
  };

  const onAnswer = async (r: QResult, timeout = false) => {
    if (answered || !q) return;
    setAnswered(true);
    const nc = r.correct ? combo + 1 : 0;
    setCombo(nc);
    tally.current.t++;
    if (r.correct) {
      tally.current.c++;
      const meta = KIND_META[q.kind];
      const base = meta.strength === 'active' ? 26 : 16;
      const dmg = Math.round(base * (1 + Math.min(nc, 10) * 0.06) * (r.hintUsed ? 0.6 : 1));
      sfx('hit');
      setHit({ who: 'boss', n: dmg, id: Date.now() });
      const nb = Math.max(0, bossHp - dmg);
      setBossHp(nb);
      if (nb <= 0) setTimeout(() => void end(true), 700);
    } else {
      const dmg = boss.hit;
      setHit({ who: 'player', n: dmg, id: Date.now() });
      const np = Math.max(0, hp - dmg);
      setHp(np);
      if (np <= 0) setTimeout(() => void end(false), 900);
    }
    const res = await recordQuestion(q, 'boss', r, nc, 0.5);
    tally.current.xp += res.xp;
    if (timeout) {
      toast("Time's up! The boss strikes.", 'bad');
      setTimeout(next, 1200);
    }
  };

  if (result) {
    const item = result.reward?.reward ? SHOP.find((i) => i.id === result.reward!.reward) : undefined;
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-lg">
        <Card className="p-7 text-center">
          <div className="text-6xl">{result.won ? '🏆' : '💀'}</div>
          <div className="mt-3 text-2xl font-bold">{result.won ? `You defeated the ${boss.name}!` : `The ${boss.name} won this time`}</div>
          <div className="mt-1 text-sm text-muted">
            {tally.current.c}/{tally.current.t} correct
          </div>
          {result.won && result.reward && (
            <div className="mt-5 space-y-2 rounded-xl bg-surface2 p-4 text-sm">
              <div className="text-lg font-bold text-warn">+{result.reward.xp} XP · +{result.reward.coins} coins</div>
              {result.reward.first && <div>🏅 Badge earned: {boss.name} slayer</div>}
              {item && (
                <div>
                  🎁 Unlocked cosmetic: <b>{item.name}</b> ({item.kind}). Equip it in Achievements → Rewards.
                </div>
              )}
              {!result.reward.first && <div className="text-muted">Rematches give smaller rewards.</div>}
            </div>
          )}
          {!result.won && <div className="mt-4 text-sm text-muted">Review the words you missed, then try again. Every answer still counted towards your mastery.</div>}
          <div className="mt-6 flex justify-center gap-2">
            <button className="btn-primary" onClick={onExit}>
              {result.won ? 'Back to bosses' : 'Try again'}
            </button>
            <button className="btn-ghost" onClick={() => navigate('/')}>
              Dashboard
            </button>
          </div>
        </Card>
      </motion.div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-3 flex items-center gap-3">
        <button className="btn-ghost !p-2" onClick={onExit} aria-label="Flee">
          <X size={18} />
        </button>
        <span className="font-semibold">{boss.name}</span>
        <ComboBadge combo={combo} />
        {boss.timePerQ > 0 && (
          <span className={cx('ml-auto chip', timeLeft < 5 ? 'bg-bad/15 text-bad' : 'bg-surface2')}>
            <Timer size={14} /> {Math.ceil(timeLeft)}s
          </span>
        )}
      </div>
      <Card className="relative mb-4 overflow-hidden p-4">
        <div className="absolute inset-0 opacity-10" style={{ background: `radial-gradient(circle at 20% 50%, ${boss.color}, transparent 60%)` }} />
        <div className="relative flex items-center gap-4">
          <motion.div key={hit?.who === 'boss' ? hit.id : 'b'} animate={hit?.who === 'boss' ? { x: [0, -10, 10, -6, 0], filter: ['brightness(1)', 'brightness(2)', 'brightness(1)'] } : { y: [0, -4, 0] }} transition={hit?.who === 'boss' ? { duration: 0.4 } : { repeat: Infinity, duration: 2.4 }} className="relative text-6xl">
            {boss.emoji}
            <AnimatePresence>
              {hit?.who === 'boss' && (
                <motion.span key={hit.id} initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -40 }} transition={{ duration: 0.9 }} className="absolute -top-2 left-full text-xl font-black text-warn">
                  -{hit.n}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
          <div className="flex-1">
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-han">{boss.zh}</span>
              <span className="tabular-nums">
                {bossHp}/{boss.hp}
              </span>
            </div>
            <ProgressBar value={bossHp / boss.hp} height={14} color={boss.color} animated={false} />
            <div className="mb-1 mt-3 flex justify-between text-sm">
              <span className="inline-flex items-center gap-1">
                <Heart size={14} className="fill-bad text-bad" /> You
              </span>
              <span className="relative tabular-nums">
                {hp}/{PLAYER_HP}
                <AnimatePresence>
                  {hit?.who === 'player' && (
                    <motion.span key={hit.id} initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -24 }} transition={{ duration: 0.9 }} className="absolute -top-4 right-0 font-black text-bad">
                      -{hit.n}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </div>
            <motion.div key={hit?.who === 'player' ? hit.id : 'p'} animate={hit?.who === 'player' ? { x: [0, -6, 6, 0] } : {}}>
              <ProgressBar value={hp / PLAYER_HP} height={10} color="rgb(var(--good))" animated={false} />
            </motion.div>
          </div>
        </div>
      </Card>
      <Card className="p-5 sm:p-7">{q && <QuestionView q={q} onAnswer={(r) => onAnswer(r)} onNext={next} />}</Card>
    </div>
  );
}
