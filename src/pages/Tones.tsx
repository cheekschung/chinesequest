import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2, Snail, X, Check, ArrowRight, Play } from 'lucide-react';
import { useApp, useAudioReady, useRoute, useScopedWords } from '../store/app';
import { Card, Kbd, PageHeader, ProgressBar, cx, useHotkeys } from '../components/ui';
import { NoAudioNotice, Pinyin } from '../components/Hanzi';
import { ScopePicker } from '../components/ScopePicker';
import { QuizRunner, ComboBadge, RoundSummary, type RoundStats } from '../components/QuizRunner';
import { speak } from '../lib/speech';
import { sfx } from '../lib/sfx';
import { markSyllable, TONE_NAMES } from '../lib/pinyin';
import { recordAnswer, saveSession } from '../lib/record';
import { tonePick, prioritized, type Question } from '../lib/questions';
import { toneBreakdown } from '../lib/stats';
import { shuffle } from '../lib/scope';
import { navigate } from '../store/app';

// Syllable sets with an unambiguous common character for each tone (used for audio drills).
const SETS: { base: string; chars: [string, string, string, string] }[] = [
  { base: 'ma', chars: ['妈', '麻', '马', '骂'] },
  { base: 'ba', chars: ['八', '拔', '把', '爸'] },
  { base: 'yi', chars: ['衣', '姨', '椅', '意'] },
  { base: 'shi', chars: ['诗', '十', '使', '是'] },
  { base: 'wu', chars: ['屋', '无', '五', '物'] },
  { base: 'tang', chars: ['汤', '糖', '躺', '烫'] },
  { base: 'fei', chars: ['飞', '肥', '匪', '费'] },
  { base: 'ti', chars: ['踢', '题', '体', '替'] },
  { base: 'hu', chars: ['呼', '湖', '虎', '户'] },
  { base: 'da', chars: ['搭', '答', '打', '大'] },
  { base: 'tong', chars: ['通', '同', '桶', '痛'] },
  { base: 'qi', chars: ['七', '骑', '起', '气'] },
];

// pitch contours on a 1-5 scale (Chao tone numbers)
const CONTOURS: Record<number, { pts: [number, number][]; chao: string; desc: string }> = {
  1: { pts: [[0, 5], [1, 5]], chao: '55', desc: 'High and level, like holding a note.' },
  2: { pts: [[0, 3], [1, 5]], chao: '35', desc: 'Rises from middle to high, like asking “huh?”' },
  3: { pts: [[0, 2], [0.45, 1], [1, 4]], chao: '214', desc: 'Dips low, then rises. In fast speech it often stays low.' },
  4: { pts: [[0, 5], [1, 1]], chao: '51', desc: 'Falls sharply from high to low, like a firm “No!”' },
  5: { pts: [[0.35, 2.5], [0.55, 2.5]], chao: '—', desc: 'Short and light. Its pitch depends on the tone before it.' },
};
const EXAMPLE = ['', '妈 mā mother', '麻 má hemp', '马 mǎ horse', '骂 mà to scold', '吗 ma question particle'];

function Contour({ tone, size = 120, play }: { tone: number; size?: number; play: number }) {
  const c = CONTOURS[tone];
  const w = size;
  const h = size * 0.7;
  const x = (t: number) => 10 + t * (w - 20);
  const y = (v: number) => h - 8 - ((v - 1) / 4) * (h - 16);
  const d = c.pts.length === 3 ? `M ${x(c.pts[0][0])} ${y(c.pts[0][1])} Q ${x(c.pts[1][0])} ${y(c.pts[1][1] - 0.9)} ${x(c.pts[2][0])} ${y(c.pts[2][1])}` : `M ${x(c.pts[0][0])} ${y(c.pts[0][1])} L ${x(c.pts[1][0])} ${y(c.pts[1][1])}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      {[1, 2, 3, 4, 5].map((v) => (
        <line key={v} x1={8} x2={w - 8} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" strokeDasharray="3 4" />
      ))}
      <motion.path key={play} d={d} fill="none" stroke={`rgb(var(--t${tone}))`} strokeWidth={tone === 5 ? 10 : 6} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: tone === 5 ? 0.25 : 0.7, ease: 'easeInOut' }} />
    </svg>
  );
}

function ToneChart() {
  const [plays, setPlays] = useState([0, 0, 0, 0, 0, 0]);
  const play = (t: number) => {
    setPlays((p) => p.map((v, i) => (i === t ? v + 1 : v)));
    void speak(t === 5 ? '吗' : SETS[0].chars[t - 1]);
  };
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {[1, 2, 3, 4, 5].map((t) => (
        <Card key={t} onClick={() => play(t)} className="flex flex-col items-center p-3 text-center">
          <Contour tone={t} play={plays[t]} />
          <div className={`text-3xl font-semibold tone-${t}`}>{t === 5 ? 'ma' : markSyllable('ma', t)}</div>
          <div className="text-xs font-semibold">{t === 5 ? 'Neutral' : `Tone ${t}`} <span className="text-muted">· {CONTOURS[t].chao}</span></div>
          <div className="mt-1 text-[11px] text-muted">{CONTOURS[t].desc}</div>
          <div className="font-han mt-1 text-xs text-muted">{EXAMPLE[t]}</div>
        </Card>
      ))}
    </div>
  );
}

interface SylQ {
  set: (typeof SETS)[number];
  tone: number;
}

/** Audio drills on single syllables: identify the tone, or pick the correct tone mark. */
function SyllableDrill({ kind, focusTone, onExit }: { kind: 'hear' | 'mark'; focusTone?: number; onExit: () => void }) {
  const audioOk = useAudioReady();
  const [qs] = useState<SylQ[]>(() =>
    Array.from({ length: 12 }, () => {
      const set = SETS[Math.floor(Math.random() * SETS.length)];
      const tone = focusTone && Math.random() < 0.5 ? focusTone : 1 + Math.floor(Math.random() * 4);
      return { set, tone };
    }),
  );
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [combo, setCombo] = useState(0);
  const [stats, setStats] = useState<RoundStats>({ correct: 0, total: 0, xp: 0, bestCombo: 0, missed: [], start: Date.now() });
  const [done, setDone] = useState(false);
  const q = qs[i];
  const char = q?.set.chars[q.tone - 1];

  const play = (slow = false) => q && speak(char, { slow });
  // play each new syllable
  useEffect(() => {
    if (q && audioOk) {
      const t = setTimeout(() => play(), 150);
      return () => clearTimeout(t);
    }
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = async (t: number) => {
    if (picked !== null || !q) return;
    setPicked(t);
    const correct = t === q.tone;
    sfx(correct ? 'correct' : 'wrong');
    const nc = correct ? combo + 1 : 0;
    setCombo(nc);
    const res = await recordAnswer({ mode: 'tones', correct, xpKind: 'tone', tone: q.tone, combo: nc, itemKey: `${kind}:${char}` });
    setStats((s) => ({ ...s, correct: s.correct + (correct ? 1 : 0), total: s.total + 1, xp: s.xp + res.xp, bestCombo: Math.max(s.bestCombo, nc) }));
  };
  const next = async () => {
    if (i + 1 < qs.length) {
      setI(i + 1);
      setPicked(null);
    } else {
      setDone(true);
      await saveSession({ mode: 'tones', start: stats.start, correct: stats.correct, total: stats.total, xp: stats.xp, label: kind === 'hear' ? 'Hear the tone' : 'Tone marks' });
    }
  };
  useHotkeys({ '1': () => answer(1), '2': () => answer(2), '3': () => answer(3), '4': () => answer(4), Enter: () => picked !== null && next(), r: () => play() }, [i, picked]);

  if (done) return <RoundSummary stats={stats} onAgain={onExit} onExit={() => navigate('/')} />;
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-4 flex items-center gap-3">
        <button className="btn-ghost !p-2" onClick={onExit} aria-label="Quit">
          <X size={18} />
        </button>
        <ProgressBar value={i / qs.length} height={10} />
        <span className="text-sm tabular-nums text-muted">
          {i + 1}/{qs.length}
        </span>
        <ComboBadge combo={combo} />
      </div>
      <Card className="p-6 text-center">
        <div className="label">{kind === 'hear' ? 'Which tone do you hear?' : 'Pick the correct tone mark'}</div>
        <div className="my-6 flex items-center justify-center gap-3">
          <button className="btn-primary !h-20 !w-20 !rounded-full" onClick={() => play()} aria-label="Play">
            <Volume2 size={32} />
          </button>
          <button className="btn-ghost !h-12 !w-12 !rounded-full" onClick={() => play(true)} aria-label="Play slowly">
            <Snail size={20} />
          </button>
        </div>
        {(kind === 'mark' || !audioOk) && (
          <div className="mb-4">
            <span className="text-4xl font-semibold">{q.set.base}</span>
            {(!audioOk || picked !== null) && <span className="font-han ml-3 text-4xl">{char}</span>}
          </div>
        )}
        {kind === 'hear' && picked !== null && <div className="font-han mb-4 text-4xl">{char}</div>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((t) => {
            const st = picked === null ? 'idle' : t === q.tone ? 'right' : picked === t ? 'wrong' : 'dim';
            return (
              <button
                key={t}
                onClick={() => answer(t)}
                disabled={picked !== null}
                className={cx('focus-ring flex flex-col items-center rounded-2xl border-2 p-3 transition', st === 'idle' && 'border-line hover:border-accent/60', st === 'right' && 'border-good bg-good/15', st === 'wrong' && 'shake border-bad bg-bad/15', st === 'dim' && 'border-line opacity-40')}
              >
                <Contour tone={t} size={70} play={0} />
                <span className={`text-2xl font-semibold tone-${t}`}>{kind === 'mark' ? markSyllable(q.set.base, t) : `${t}`}</span>
                <span className="text-[11px] text-muted">
                  <Kbd>{t}</Kbd> {kind === 'hear' ? ['', 'level', 'rising', 'dipping', 'falling'][t] : ''}
                </span>
              </button>
            );
          })}
        </div>
        {picked !== null && (
          <div className={cx('mt-5 rounded-xl p-3 text-sm', picked === q.tone ? 'bg-good/10' : 'bg-bad/10')}>
            <div className={cx('mb-1 flex items-center justify-center gap-2 font-semibold', picked === q.tone ? 'text-good' : 'text-bad')}>
              {picked === q.tone ? <Check size={16} /> : <X size={16} />} {picked === q.tone ? 'Correct!' : `That was tone ${q.tone}`}
            </div>
            <span className={`text-lg font-semibold tone-${q.tone}`}>{markSyllable(q.set.base, q.tone)}</span> <span className="font-han">{char}</span> · {TONE_NAMES[q.tone]}
            <div className="mt-2 flex justify-center gap-2">
              {[1, 2, 3, 4].map((t) => (
                <button key={t} className={`btn-ghost !py-1 text-xs tone-${t}`} onClick={() => speak(q.set.chars[t - 1])}>
                  {markSyllable(q.set.base, t)} {q.set.chars[t - 1]}
                </button>
              ))}
            </div>
            <button className="btn-primary mt-3" onClick={next} autoFocus>
              Next <ArrowRight size={16} />
            </button>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function Tones() {
  const { profile } = useApp();
  const { words } = useScopedWords();
  const audioOk = useAudioReady();
  const { query } = useRoute();
  const focus = Number(query.get('tone')) || undefined;
  const [game, setGame] = useState<null | 'hear' | 'mark' | 'words'>(null);
  const [wordQs, setWordQs] = useState<Question[]>([]);
  const breakdown = toneBreakdown(profile);
  const totals = breakdown.reduce((a, b) => ({ c: a.c + Math.round((b.acc * b.total) / 100), t: a.t + b.total }), { c: 0, t: 0 });

  if (game === 'hear' || game === 'mark') return <SyllableDrill kind={game} focusTone={focus} onExit={() => setGame(null)} />;
  if (game === 'words') return <QuizRunner mode="tones" questions={wordQs} label="Word tones" onExit={() => setGame(null)} />;

  const startWords = () => {
    const pool = focus ? words.filter((w) => w.pinyin && tonePick(w)) : words;
    const qs: Question[] = [];
    for (const w of shuffle(prioritized(pool, 40))) {
      for (let k = 0; k < 4; k++) {
        const q = tonePick(w);
        if (q && (!focus || q.focus?.tone === focus || k === 3)) {
          qs.push(q);
          break;
        }
      }
      if (qs.length >= 12) break;
    }
    setWordQs(qs);
    setGame('words');
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Pinyin & Tones" zh="拼音和声调" subtitle="Mandarin has four tones plus a light neutral tone. Click a card to hear it." right={<ScopePicker />} />
      {!audioOk && <NoAudioNotice />}
      <ToneChart />
      {focus && (
        <div className="rounded-xl border border-accent/40 bg-accent/5 px-4 py-2 text-sm">
          Focusing on <b>{focus === 5 ? 'the neutral tone' : `tone ${focus}`}</b>: drills will feature it more often.{' '}
          <a href="#/tones" className="text-accent underline">
            Clear focus
          </a>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid gap-3 sm:grid-cols-3 lg:col-span-2">
          <Card onClick={audioOk ? () => setGame('hear') : undefined} className={cx('p-5', !audioOk && 'opacity-50')}>
            <div className="text-2xl">👂</div>
            <div className="mt-2 font-semibold">Hear the tone</div>
            <div className="text-sm text-muted">Listen to a syllable and say which tone it is.</div>
            {!audioOk && <div className="mt-2 text-xs text-warn">Needs audio</div>}
          </Card>
          <Card onClick={() => setGame('mark')} className="p-5">
            <div className="text-2xl">✍️</div>
            <div className="mt-2 font-semibold">Tone marks</div>
            <div className="text-sm text-muted">Hear it, then pick mā, má, mǎ or mà.</div>
          </Card>
          <Card onClick={words.length ? startWords : undefined} className={cx('p-5', !words.length && 'opacity-50')}>
            <div className="text-2xl">🀄</div>
            <div className="mt-2 font-semibold">Characters ↔ pinyin</div>
            <div className="text-sm text-muted">Match your vocabulary to its correct tones.</div>
          </Card>
        </div>
        <Card className="p-5">
          <div className="mb-1 flex items-center justify-between">
            <div className="font-semibold">Tone accuracy</div>
            <div className="text-sm font-bold">{totals.t ? `${Math.round((totals.c / totals.t) * 100)}%` : '–'}</div>
          </div>
          <div className="mb-3 text-xs text-muted">Tracked separately from vocabulary. Click a tone to drill it.</div>
          <div className="space-y-2.5">
            {breakdown.map((b) => (
              <button key={b.tone} className="focus-ring block w-full rounded-lg text-left hover:bg-surface2" onClick={() => navigate(`/tones?tone=${b.tone}`)}>
                <div className="flex justify-between text-sm">
                  <span className={`font-semibold tone-${b.tone}`}>{b.label}</span>
                  <span className="tabular-nums text-muted">{b.total ? `${b.acc}% · ${b.total}` : 'no data'}</span>
                </div>
                <ProgressBar value={b.acc / 100} height={6} color={`rgb(var(--t${b.tone}))`} animated={false} />
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-surface2 p-3 text-xs text-muted">
            <b className="text-ink">Tip:</b> two third tones in a row: the first becomes rising, so 你好 is said <Pinyin text="níhǎo" force />. Dictionary tones are always shown here.
          </div>
        </Card>
      </div>
      <div className="flex justify-center">
        <button className="btn-primary" onClick={() => setGame(audioOk ? 'hear' : 'mark')}>
          <Play size={16} /> Quick tone drill
        </button>
      </div>
    </div>
  );
}
