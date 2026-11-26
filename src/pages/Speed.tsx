import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Heart, Timer, X, Trophy, Infinity as InfinityIcon } from 'lucide-react';
import { useApp, useAudioReady, useScopedWords, navigate } from '../store/app';
import { GameSetup, OptionGroup } from '../components/GameSetup';
import { Card, cx, useInterval } from '../components/ui';
import { QuestionView, type QResult } from '../components/QuestionView';
import { ComboBadge, RoundSummary, recordQuestion, type RoundStats } from '../components/QuizRunner';
import { buildQuestion, prioritized, type QKind, type Question } from '../lib/questions';
import { comboMultiplier } from '../lib/xp';
import { saveSession, submitHighScore } from '../lib/record';
import type { Word } from '../types';

type Mode = '30' | '60' | '120' | 'survival' | 'endless';
const MODES: { value: Mode; label: string }[] = [
  { value: '30', label: '30 s' },
  { value: '60', label: '60 s' },
  { value: '120', label: '120 s' },
  { value: 'survival', label: 'Survival ❤️❤️❤️' },
  { value: 'endless', label: 'Endless practice' },
];

export default function Speed() {
  const { words } = useScopedWords();
  const { profile } = useApp();
  const [mode, setMode] = useState<Mode>('60');
  const [run, setRun] = useState<{ mode: Mode; pool: Word[]; id: number } | null>(null);
  if (run) return <SpeedRun key={run.id} mode={run.mode} pool={run.pool} onExit={() => setRun(null)} />;
  return (
    <GameSetup
      title="Speed Challenge"
      zh="速度挑战"
      description="Answer as many as you can. Speed earns bonus points, but every wrong answer costs 15 points and resets your combo, so guessing doesn't pay."
      wordsInScope={words.length}
      onStart={() => setRun({ mode, pool: words, id: Date.now() })}
      aside={
        <div className="space-y-1.5">
          <div className="font-semibold text-ink">Personal bests</div>
          {MODES.filter((m) => m.value !== 'endless').map((m) => (
            <div key={m.value} className="flex justify-between">
              <span>{m.label}</span>
              <span className="tabular-nums">{profile.highScores[`speed-${m.value}`] ?? '–'}</span>
            </div>
          ))}
          <div className="flex justify-between">
            <span>Most correct in 60 s</span>
            <span className="tabular-nums">{profile.highScores['speed-60-correct'] ?? '–'}</span>
          </div>
          <div className="pt-2">Questions get harder as your combo grows: more answer types and closer distractors.</div>
        </div>
      }
    >
      <OptionGroup label="Mode" value={mode} onChange={setMode} options={MODES} />
    </GameSetup>
  );
}

function SpeedRun({ mode, pool, onExit }: { mode: Mode; pool: Word[]; onExit: () => void }) {
  const { words: all } = useApp();
  const audioOk = useAudioReady();
  const timed = mode === '30' || mode === '60' || mode === '120';
  const [timeLeft, setTimeLeft] = useState(timed ? Number(mode) : 0);
  const [lives, setLives] = useState(mode === 'survival' ? 3 : Infinity);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [q, setQ] = useState<Question | null>(null);
  const [done, setDone] = useState<null | { best: boolean }>(null);
  const stats = useRef<RoundStats>({ correct: 0, total: 0, xp: 0, bestCombo: 0, missed: [], start: Date.now() });
  const shownAt = useRef(Date.now());
  const recent = useRef<string[]>([]);
  const order = useRef<Word[]>(prioritized(pool, pool.length));
  const cursor = useRef(0);
  const [flash, setFlash] = useState<null | { pts: number; id: number }>(null);

  const nextQuestion = () => {
    const c = stats.current.correct;
    const kinds: QKind[] = ['mc_meaning'];
    if (c >= 6) kinds.push('mc_hanzi');
    if (c >= 14) kinds.push('mc_pinyin');
    if (c >= 20) kinds.push('tone_pick');
    if (c >= 10 && audioOk) kinds.push('listen_hanzi');
    for (let tries = 0; tries < 20; tries++) {
      // cycle through words in priority order, avoid immediate repeats
      const w = order.current[cursor.current++ % order.current.length];
      if (recent.current.includes(w.id) && pool.length > 6) continue;
      const k = kinds[Math.floor(Math.random() * kinds.length)];
      const nq = buildQuestion(k, w, all.length >= 4 ? all : pool) ?? buildQuestion('mc_meaning', w, all);
      if (nq) {
        recent.current = [...recent.current.slice(-4), w.id];
        shownAt.current = Date.now();
        setQ(nq);
        return;
      }
    }
  };
  useEffect(nextQuestion, []); // eslint-disable-line react-hooks/exhaustive-deps

  useInterval(() => setTimeLeft((t) => Math.max(0, t - 0.1)), timed && !done ? 100 : null);
  useEffect(() => {
    if (timed && timeLeft <= 0 && !done) void finish();
  }, [timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const finish = async () => {
    if (done) return;
    const st = stats.current;
    let best = false;
    if (mode !== 'endless') {
      best = await submitHighScore(`speed-${mode}`, score);
      if (mode === '60') await submitHighScore('speed-60-correct', st.correct);
    }
    await saveSession({ mode: 'speed', start: st.start, correct: st.correct, total: st.total, xp: st.xp, score, label: `Speed ${mode}` });
    setDone({ best });
  };

  const onAnswer = async (r: QResult) => {
    if (!q || done) return;
    const secs = (Date.now() - shownAt.current) / 1000;
    const nc = r.correct ? combo + 1 : 0;
    setCombo(nc);
    stats.current.total++;
    let pts: number;
    if (r.correct) {
      stats.current.correct++;
      stats.current.bestCombo = Math.max(stats.current.bestCombo, nc);
      pts = Math.round(10 * comboMultiplier(nc)) + (secs < 2 ? 5 : secs < 4 ? 2 : 0);
    } else {
      pts = -15;
      if (q.word && !stats.current.missed.some((m) => m.id === q.word!.id)) stats.current.missed.push(q.word);
      if (mode === 'survival') setLives((l) => l - 1);
    }
    setScore((s) => Math.max(0, s + pts));
    setFlash({ pts, id: Date.now() });
    const res = await recordQuestion(q, 'speed', r, nc, 0.8);
    stats.current.xp += res.xp;
  };

  useEffect(() => {
    if (lives <= 0 && !done) void finish();
  }, [lives]); // eslint-disable-line react-hooks/exhaustive-deps

  if (done)
    return (
      <RoundSummary
        stats={stats.current}
        title={mode === 'survival' ? 'Out of lives!' : mode === 'endless' ? 'Session complete' : "Time's up!"}
        onAgain={onExit}
        onExit={() => navigate('/')}
        extra={
          <div className="mt-4 rounded-xl bg-surface2 p-3 text-sm">
            Score <span className="text-xl font-bold">{score}</span> · {stats.current.correct} correct
            {done.best && <span className="ml-2 chip bg-warn/20 text-warn">🏆 New personal best</span>}
          </div>
        }
      />
    );

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className="btn-ghost !p-2" onClick={mode === 'endless' ? finish : onExit} aria-label={mode === 'endless' ? 'Finish' : 'Quit'}>
          <X size={18} />
        </button>
        {timed && (
          <span className={cx('chip text-base font-bold', timeLeft < 10 ? 'bg-bad/15 text-bad' : 'bg-surface2')}>
            <Timer size={16} /> {Math.ceil(timeLeft)}
          </span>
        )}
        {mode === 'survival' && (
          <span className="chip bg-surface2 text-base">
            {[0, 1, 2].map((k) => (
              <Heart key={k} size={16} className={k < lives ? 'fill-bad text-bad' : 'text-muted'} />
            ))}
          </span>
        )}
        {mode === 'endless' && (
          <span className="chip bg-surface2">
            <InfinityIcon size={14} /> Endless
          </span>
        )}
        <span className="relative chip bg-surface2 text-base font-bold">
          <Trophy size={16} className="text-warn" /> {score}
          {flash && (
            <motion.span key={flash.id} initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -24 }} transition={{ duration: 0.8 }} className={cx('absolute -right-2 -top-3 text-sm font-bold', flash.pts > 0 ? 'text-good' : 'text-bad')}>
              {flash.pts > 0 ? `+${flash.pts}` : flash.pts}
            </motion.span>
          )}
        </span>
        <span className="text-sm text-muted">{stats.current.correct} correct</span>
        <span className="ml-auto">
          <ComboBadge combo={combo} />
        </span>
      </div>
      <Card className="p-5 sm:p-7">{q && <QuestionView q={q} onAnswer={onAnswer} onNext={nextQuestion} fast />}</Card>
      {mode === 'endless' && (
        <div className="mt-3 text-center">
          <button className="btn-ghost" onClick={finish}>
            Finish session
          </button>
        </div>
      )}
    </div>
  );
}
