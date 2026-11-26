// Runs a list of questions: records every answer, tracks combos, re-asks misses, shows a summary.
import { useRef, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Flame, X, RotateCcw, Play } from 'lucide-react';
import type { GameMode, Word } from '../types';
import type { Question } from '../lib/questions';
import { KIND_META, wordsInSentence } from '../lib/questions';
import { recordAnswer, recordSkillOnly, saveSession } from '../lib/record';
import { comboMultiplier } from '../lib/xp';
import { db } from '../lib/db';
import { sfx } from '../lib/sfx';
import { QuestionView, type QResult } from './QuestionView';
import { Card, ProgressBar, cx } from './ui';
import { Hanzi, Pinyin } from './Hanzi';
import { navigate } from '../store/app';

/** Record one answered question with the right skill, strength and XP. */
export async function recordQuestion(q: Question, mode: GameMode, r: QResult, combo: number, xpScale = 1) {
  const meta = KIND_META[q.kind];
  if (q.sentence) {
    const all = await db.words.toArray();
    const inside = wordsInSentence(q.sentence, all);
    const res = await recordAnswer({
      mode,
      correct: r.correct,
      xpKind: meta.xp,
      combo,
      sentenceId: q.sentence.id,
      wordId: inside[0]?.id,
      skill: inside[0] ? meta.skill : undefined,
      alsoSkills: meta.also,
      strength: meta.strength,
      xpScale,
    });
    await recordSkillOnly(inside.slice(1).map((w) => w.id), 'sentence', r.correct);
    return res;
  }
  return recordAnswer({
    mode,
    correct: r.correct,
    xpKind: meta.xp,
    combo,
    wordId: q.word?.id,
    skill: meta.skill,
    alsoSkills: meta.also,
    strength: meta.strength,
    hintUsed: r.hintUsed,
    tone: q.kind === 'tone_pick' ? q.focus?.tone : undefined,
    xpScale,
  });
}

export interface RoundStats {
  correct: number;
  total: number;
  xp: number;
  bestCombo: number;
  missed: Word[];
  start: number;
}

export function ComboBadge({ combo }: { combo: number }) {
  const mult = comboMultiplier(combo);
  if (combo < 2) return null;
  return (
    <motion.span key={combo} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className={cx('chip font-bold', mult > 1 ? 'bg-warn/20 text-warn' : 'bg-surface2 text-muted')}>
      <Flame size={12} /> {combo} combo {mult > 1 && `· ${mult}×`}
    </motion.span>
  );
}

export function QuizRunner({ mode, questions, label, onExit, onAgain, requeueWrong = true, header }: { mode: GameMode; questions: Question[]; label: string; onExit: () => void; onAgain?: () => void; requeueWrong?: boolean; header?: ReactNode }) {
  const [queue, setQueue] = useState(questions);
  const [i, setI] = useState(0);
  const [combo, setCombo] = useState(0);
  const [stats, setStats] = useState<RoundStats>({ correct: 0, total: 0, xp: 0, bestCombo: 0, missed: [], start: Date.now() });
  const [done, setDone] = useState(false);
  const requeued = useRef(new Set<string>());
  const firstTry = useRef({ c: 0, t: 0 });

  const q = queue[i];

  const onAnswer = async (r: QResult) => {
    const isRetry = q.key.endsWith('-retry');
    const nextCombo = r.correct ? combo + 1 : 0;
    setCombo(nextCombo);
    if (r.correct && nextCombo > 0 && nextCombo % 5 === 0) sfx('combo');
    const res = await recordQuestion(q, mode, r, nextCombo);
    if (!isRetry) {
      firstTry.current.t++;
      if (r.correct) firstTry.current.c++;
    }
    setStats((s) => ({
      ...s,
      correct: s.correct + (r.correct && !isRetry ? 1 : 0),
      total: s.total + (isRetry ? 0 : 1),
      xp: s.xp + res.xp,
      bestCombo: Math.max(s.bestCombo, nextCombo),
      missed: !r.correct && q.word && !s.missed.some((m) => m.id === q.word!.id) ? [...s.missed, q.word] : s.missed,
    }));
    // "Again": show a missed item once more at the end of the round
    if (!r.correct && requeueWrong && !isRetry && !requeued.current.has(q.key)) {
      requeued.current.add(q.key);
      setQueue((qq) => [...qq, { ...q, key: q.key + '-retry' }]);
    }
  };

  const next = async () => {
    if (i + 1 < queue.length) setI(i + 1);
    else {
      setDone(true);
      await saveSession({ mode, start: stats.start, correct: firstTry.current.c, total: firstTry.current.t, xp: stats.xp, label });
    }
  };

  if (done) return <RoundSummary stats={stats} onAgain={onAgain ?? onExit} onExit={() => navigate('/')} />;
  if (!q) return null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-3">
        <button className="btn-ghost !p-2" onClick={onExit} aria-label="Quit round">
          <X size={18} />
        </button>
        <ProgressBar value={i / queue.length} height={10} />
        <span className="shrink-0 text-sm tabular-nums text-muted">
          {i + 1}/{queue.length}
        </span>
        <ComboBadge combo={combo} />
      </div>
      {header}
      <Card className="p-5 sm:p-7">
        <QuestionView q={q} onAnswer={onAnswer} onNext={next} />
      </Card>
    </div>
  );
}

export function RoundSummary({ stats, onAgain, onExit, title, extra }: { stats: RoundStats; onAgain: () => void; onExit: () => void; title?: string; extra?: ReactNode }) {
  const acc = stats.total ? stats.correct / stats.total : 0;
  const perfect = stats.total >= 5 && stats.correct === stats.total;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl">
      <Card className="p-6 text-center">
        <div className="text-5xl">{perfect ? '🏆' : acc >= 0.8 ? '🎉' : acc >= 0.5 ? '💪' : '📘'}</div>
        <div className="mt-2 text-2xl font-bold">{title ?? (perfect ? 'Perfect round!' : acc >= 0.8 ? 'Great work!' : acc >= 0.5 ? 'Good effort' : 'Keep practising')}</div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-surface2 p-3">
            <div className="text-2xl font-bold">{Math.round(acc * 100)}%</div>
            <div className="text-xs text-muted">Accuracy (first try)</div>
          </div>
          <div className="rounded-xl bg-surface2 p-3">
            <div className="text-2xl font-bold text-warn">+{stats.xp}</div>
            <div className="text-xs text-muted">XP earned</div>
          </div>
          <div className="rounded-xl bg-surface2 p-3">
            <div className="text-2xl font-bold">{stats.bestCombo}</div>
            <div className="text-xs text-muted">Best combo</div>
          </div>
        </div>
        {extra}
        {stats.missed.length > 0 && (
          <div className="mt-5 text-left">
            <div className="label mb-2">Words to review</div>
            <div className="flex flex-wrap gap-2">
              {stats.missed.map((w) => (
                <a key={w.id} href={`#/practice?scope=word:${w.id}`} className="rounded-xl border border-line px-3 py-1.5 hover:border-accent/60">
                  <Hanzi text={w.hanzi} size="sm" className="!text-xl" /> <Pinyin text={w.pinyin} className="ml-1 text-xs" />
                </a>
              ))}
            </div>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {stats.missed.length > 0 && (
            <button className="btn-outline" onClick={() => navigate(`/practice?scope=ids:${stats.missed.map((w) => w.id).join(',')}`)}>
              <RotateCcw size={16} /> Practise mistakes
            </button>
          )}
          <button className="btn-primary" onClick={onAgain}>
            <Play size={16} /> Play again
          </button>
          <button className="btn-ghost" onClick={onExit}>
            Dashboard
          </button>
        </div>
      </Card>
    </motion.div>
  );
}
