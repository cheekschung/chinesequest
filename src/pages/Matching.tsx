import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, X, Timer, Target, Trophy } from 'lucide-react';
import { useApp, useScopedWords, useAudioReady, navigate } from '../store/app';
import { GameSetup, OptionGroup } from '../components/GameSetup';
import { Card, ProgressBar, cx, useInterval } from '../components/ui';
import { ComboBadge, RoundSummary, type RoundStats } from '../components/QuizRunner';
import { Pinyin } from '../components/Hanzi';
import { prioritized } from '../lib/questions';
import { shuffle } from '../lib/scope';
import { recordAnswer, saveSession, submitHighScore, awardBonusXp } from '../lib/record';
import { updateProfile } from '../lib/db';
import { comboMultiplier } from '../lib/xp';
import { speak } from '../lib/speech';
import { sfx } from '../lib/sfx';
import type { SkillKey, Word } from '../types';

type PairType = 'zh-en' | 'zh-py' | 'py-en' | 'audio-zh';
const TYPES: { value: PairType; label: string; skill: SkillKey }[] = [
  { value: 'zh-en', label: '汉字 ↔ English', skill: 'recognition' },
  { value: 'zh-py', label: '汉字 ↔ Pinyin', skill: 'pinyin' },
  { value: 'py-en', label: 'Pinyin ↔ English', skill: 'meaning' },
  { value: 'audio-zh', label: '🔊 ↔ 汉字', skill: 'listening' },
];
const LEVELS = [
  { name: 'Easy', pairs: 5, time: 75 },
  { name: 'Medium', pairs: 6, time: 65 },
  { name: 'Hard', pairs: 8, time: 70 },
  { name: 'Expert', pairs: 10, time: 70 },
  { name: 'Master', pairs: 12, time: 65 },
];

interface Tile {
  id: string;
  wordId: string;
  side: 'L' | 'R';
  kind: 'hanzi' | 'english' | 'pinyin' | 'audio';
  text: string;
}

function face(w: Word, kind: Tile['kind']): string {
  return kind === 'hanzi' ? w.hanzi : kind === 'english' ? w.definition.split(';')[0] : kind === 'pinyin' ? w.pinyin : w.hanzi;
}

export default function Matching() {
  const { words } = useScopedWords();
  const { profile } = useApp();
  const audioOk = useAudioReady();
  const [type, setType] = useState<PairType>('zh-en');
  const recommended = Math.min(LEVELS.length - 1, profile.matchLevel[type] ?? 0);
  const [level, setLevel] = useState<number | null>(null);
  const lv = level ?? recommended;
  const [game, setGame] = useState<{ words: Word[]; level: number; type: PairType } | null>(null);

  if (game) return <Board key={game.words.map((w) => w.id).join()} game={game} onExit={() => setGame(null)} />;
  const maxPairs = Math.min(LEVELS[lv].pairs, words.length);
  return (
    <GameSetup
      title="Matching Game"
      zh="配对游戏"
      description="Match each item on the left with its partner on the right before the timer runs out. Wrong matches cost 3 seconds and break your combo."
      wordsInScope={words.length}
      audio={type === 'audio-zh'}
      onStart={() => setGame({ words: prioritized(words, maxPairs), level: lv, type })}
      aside={
        <div className="space-y-2">
          <div>
            <span className="font-semibold text-ink">Difficulty adapts:</span> finish a board with 90%+ accuracy and the next level is recommended automatically.
          </div>
          <div>+10 XP per pair (with combo multiplier) and a bonus for accurate rounds.</div>
          <div className="pt-1 font-semibold text-ink">High scores</div>
          {LEVELS.map((l, i) => (
            <div key={l.name} className="flex justify-between">
              <span>{l.name}</span>
              <span className="tabular-nums">{profile.highScores[`match-${type}-${i}`] ?? '–'}</span>
            </div>
          ))}
        </div>
      }
    >
      <OptionGroup label="Match" value={type} onChange={setType} options={TYPES.filter((t) => audioOk || t.value !== 'audio-zh').map((t) => ({ value: t.value, label: t.label }))} />
      <OptionGroup
        label={`Difficulty · recommended: ${LEVELS[recommended].name}`}
        value={String(lv)}
        onChange={(v) => setLevel(Number(v))}
        options={LEVELS.map((l, i) => ({ value: String(i), label: `${l.name}${i === recommended ? ' ★' : ''}` }))}
      />
      <div className="text-xs text-muted">
        {maxPairs} pairs · {LEVELS[lv].time} seconds
      </div>
    </GameSetup>
  );
}

function Board({ game, onExit }: { game: { words: Word[]; level: number; type: PairType }; onExit: () => void }) {
  const { type, words } = game;
  const L = LEVELS[game.level];
  const meta = TYPES.find((t) => t.value === type)!;
  const [lk, rk] = (type === 'zh-en' ? ['hanzi', 'english'] : type === 'zh-py' ? ['hanzi', 'pinyin'] : type === 'py-en' ? ['pinyin', 'english'] : ['audio', 'hanzi']) as [Tile['kind'], Tile['kind']];
  const left = useMemo(() => shuffle(words.map((w) => ({ id: `L${w.id}`, wordId: w.id, side: 'L' as const, kind: lk, text: face(w, lk) }))), [words, lk]);
  const right = useMemo(() => shuffle(words.map((w) => ({ id: `R${w.id}`, wordId: w.id, side: 'R' as const, kind: rk, text: face(w, rk) }))), [words, rk]);
  const [sel, setSel] = useState<Tile | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string[]>([]);
  const [left_s, setLeftS] = useState(L.time);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [over, setOver] = useState<null | { won: boolean; stats: RoundStats; best: boolean; bonus: number }>(null);
  const stats = useRef<RoundStats>({ correct: 0, total: 0, xp: 0, bestCombo: 0, missed: [], start: Date.now() });
  const byId = useMemo(() => new Map(words.map((w) => [w.id, w])), [words]);

  useInterval(() => setLeftS((s) => Math.max(0, s - 0.1)), over ? null : 100);
  useEffect(() => {
    if (left_s <= 0 && !over) void end(false);
  }, [left_s]); // eslint-disable-line react-hooks/exhaustive-deps

  const end = async (won: boolean) => {
    const st = stats.current;
    const acc = st.total ? st.correct / st.total : 0;
    let bonus = 0;
    let final = score;
    if (won) {
      final += Math.round(left_s * 10);
      if (acc >= 0.9) bonus = await awardBonusXp(Math.round(words.length * 4));
    }
    const best = await submitHighScore(`match-${type}-${game.level}`, final);
    await saveSession({ mode: 'matching', start: st.start, correct: st.correct, total: st.total, xp: st.xp + bonus, score: final, label: `Matching ${type} ${L.name}` });
    // adaptive difficulty
    await updateProfile((p) => {
      const cur = p.matchLevel[type] ?? 0;
      if (won && acc >= 0.9 && game.level >= cur) p.matchLevel[type] = Math.min(LEVELS.length - 1, game.level + 1);
      else if (!won && acc < 0.6 && game.level <= cur) p.matchLevel[type] = Math.max(0, cur - 1);
    });
    setScore(final);
    setOver({ won, stats: { ...st, xp: st.xp + bonus }, best, bonus });
  };

  const choose = async (t: Tile) => {
    if (over || matched.has(t.wordId)) return;
    if (t.kind === 'audio') void speak(t.text);
    if (!sel || sel.side === t.side) {
      setSel(t);
      return;
    }
    const a = sel.side === 'L' ? sel : t; // prompt side
    const b = sel.side === 'L' ? t : sel;
    setSel(null);
    const correct = a.wordId === b.wordId;
    const nextCombo = correct ? combo + 1 : 0;
    setCombo(nextCombo);
    stats.current.total++;
    if (correct) {
      sfx(nextCombo % 5 === 0 ? 'combo' : 'correct');
      stats.current.correct++;
      stats.current.bestCombo = Math.max(stats.current.bestCombo, nextCombo);
      const nm = new Set(matched).add(a.wordId);
      setMatched(nm);
      setScore((s) => s + Math.round(100 * comboMultiplier(nextCombo)));
      const res = await recordAnswer({ mode: 'matching', wordId: a.wordId, skill: meta.skill, correct: true, strength: 'passive', xpKind: 'match', combo: nextCombo });
      stats.current.xp += res.xp;
      if (nm.size === words.length) void end(true);
    } else {
      sfx('wrong');
      setWrong([a.id, b.id]);
      setTimeout(() => setWrong([]), 450);
      setMistakes((m) => m + 1);
      setLeftS((s) => Math.max(0, s - 3));
      const w = byId.get(a.wordId)!;
      if (!stats.current.missed.some((m) => m.id === w.id)) stats.current.missed.push(w);
      await recordAnswer({ mode: 'matching', wordId: a.wordId, skill: meta.skill, correct: false, strength: 'passive', xpKind: 'match' });
    }
  };

  if (over)
    return (
      <RoundSummary
        stats={over.stats}
        title={over.won ? 'Board cleared!' : "Time's up!"}
        onAgain={onExit}
        onExit={() => navigate('/')}
        extra={
          <div className="mt-4 rounded-xl bg-surface2 p-3 text-sm">
            Score <span className="font-bold">{score}</span>
            {over.best && <span className="ml-2 chip bg-warn/20 text-warn">🏆 New high score</span>}
            {over.bonus > 0 && <div className="mt-1 text-good">+{over.bonus} XP accuracy bonus</div>}
          </div>
        }
      />
    );

  const acc = stats.current.total ? Math.round((stats.current.correct / stats.current.total) * 100) : 100;
  const renderTile = (t: Tile) => {
    const done = matched.has(t.wordId);
    const isSel = sel?.id === t.id;
    const isWrong = wrong.includes(t.id);
    return (
      <AnimatePresence key={t.id}>
        {!done && (
          <motion.button
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, backgroundColor: 'rgb(16 185 129 / 0.3)' }}
            onClick={() => choose(t)}
            className={cx(
              'focus-ring flex min-h-[58px] w-full items-center justify-center rounded-xl border-2 px-3 py-2 text-center transition',
              isSel ? 'border-accent bg-accent/15' : 'border-line bg-surface hover:border-accent/50',
              isWrong && 'shake !border-bad !bg-bad/15',
            )}
          >
            {t.kind === 'hanzi' ? <span className="font-han text-2xl">{t.text}</span> : t.kind === 'pinyin' ? <Pinyin text={t.text} force className="text-lg" /> : t.kind === 'audio' ? <Volume2 size={22} className={isSel ? 'text-accent' : 'text-muted'} /> : <span className="text-sm">{t.text}</span>}
          </motion.button>
        )}
      </AnimatePresence>
    );
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button className="btn-ghost !p-2" onClick={onExit} aria-label="Quit">
          <X size={18} />
        </button>
        <span className={cx('chip text-sm', left_s < 10 ? 'bg-bad/15 text-bad' : 'bg-surface2')}>
          <Timer size={14} /> {Math.ceil(left_s)}s
        </span>
        <span className="chip bg-surface2 text-sm">
          <Target size={14} /> {acc}%
        </span>
        <span className="chip bg-surface2 text-sm">
          <Trophy size={14} /> {score}
        </span>
        <span className="text-xs text-muted">{mistakes} mistakes</span>
        <span className="ml-auto">
          <ComboBadge combo={combo} />
        </span>
      </div>
      <ProgressBar value={left_s / L.time} height={6} className="mb-4" color={left_s < 10 ? 'rgb(var(--bad))' : undefined} animated={false} />
      <Card className="p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-2">{left.map(renderTile)}</div>
          <div className="flex flex-col gap-2">{right.map(renderTile)}</div>
        </div>
      </Card>
      <div className="mt-3 text-center text-xs text-muted">
        {matched.size}/{words.length} matched · {L.name}
      </div>
    </div>
  );
}
