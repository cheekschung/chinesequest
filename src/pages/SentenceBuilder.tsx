import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, Lock, Play, Star } from 'lucide-react';
import { db } from '../lib/db';
import { useApp, useScopedWords } from '../store/app';
import { QuizRunner } from '../components/QuizRunner';
import { Card, PageHeader, ProgressBar, cx } from '../components/ui';
import { ScopePicker } from '../components/ScopePicker';
import { SENTENCES, CATEGORY_META } from '../data/sentences';
import { buildQuestion, type Question } from '../lib/questions';
import { shuffle } from '../lib/scope';
import type { SentenceCategory } from '../types';

const ORDER = Object.keys(CATEGORY_META) as SentenceCategory[];

export default function SentenceBuilder() {
  const { words } = useScopedWords();
  const { words: all } = useApp();
  const attempts = useLiveQuery(() => db.attempts.filter((a) => !!a.sentenceId).toArray(), []) ?? [];
  const [qs, setQs] = useState<Question[] | null>(null);
  const [lastCat, setLastCat] = useState<SentenceCategory | 'mix'>('mix');

  const solved = useMemo(() => new Set(attempts.filter((a) => a.correct).map((a) => a.sentenceId!)), [attempts]);
  const tried = useMemo(() => new Set(attempts.map((a) => a.sentenceId!)), [attempts]);
  const progress = ORDER.map((c) => {
    const list = SENTENCES.filter((s) => s.category === c);
    const n = list.filter((s) => solved.has(s.id)).length;
    return { c, total: list.length, solved: n };
  });
  const recommended = progress.find((p) => p.solved / p.total < 0.75)?.c ?? 'mix';

  const start = (cat: SentenceCategory | 'mix') => {
    setLastCat(cat);
    let list = cat === 'mix' ? SENTENCES : SENTENCES.filter((s) => s.category === cat);
    if (cat === 'mix') {
      // adaptive mix: unsolved first, weighted towards the recommended level, then words from the current study set
      const lvl = CATEGORY_META[recommended === 'mix' ? 'complex' : recommended].level;
      const hanzi = words.map((w) => w.hanzi);
      list = shuffle(list)
        .filter((s) => s.level <= lvl + 1)
        .sort((a, b) => Number(solved.has(a.id)) - Number(solved.has(b.id)) || Number(hanzi.some((h) => b.display.includes(h))) - Number(hanzi.some((h) => a.display.includes(h))))
        .slice(0, 6);
    } else list = shuffle(list);
    setQs(list.map((s) => buildQuestion('sentence_order', undefined, all, s)!).filter(Boolean));
  };

  if (qs) return <QuizRunner mode="sentence" questions={qs} label={`Sentences ${lastCat}`} onExit={() => setQs(null)} onAgain={() => start(lastCat)} />;

  return (
    <div>
      <PageHeader title="Sentence Builder" zh="造句" subtitle="Drag or tap the words into a correct sentence. Every sentence is hand-checked, and all valid word orders are accepted." right={<ScopePicker />} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold">Grammar path</div>
              <div className="text-xs text-muted">
                {solved.size}/{SENTENCES.length} sentences solved · {tried.size} attempted
              </div>
            </div>
            <button className="btn-primary" onClick={() => start('mix')} autoFocus>
              <Play size={16} /> Adaptive round
            </button>
          </div>
          <div className="space-y-2">
            {progress.map((p, i) => {
              const meta = CATEGORY_META[p.c];
              const prevDone = i === 0 || progress[i - 1].solved >= 1;
              const rec = p.c === recommended;
              return (
                <button
                  key={p.c}
                  onClick={() => start(p.c)}
                  className={cx('focus-ring flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:border-accent/60 hover:bg-surface2', rec ? 'border-accent/60 bg-accent/5' : 'border-line')}
                >
                  <span className={cx('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold', p.solved === p.total ? 'bg-good/20 text-good' : 'bg-surface2 text-muted')}>
                    {p.solved === p.total ? <CheckCircle2 size={18} /> : !prevDone ? <Lock size={14} /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      {meta.label} <span className="font-han font-normal text-muted">{meta.zh}</span>
                      {rec && (
                        <span className="chip bg-accent/15 text-accent">
                          <Star size={10} /> Next
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <ProgressBar value={p.solved / p.total} height={5} animated={false} />
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {p.solved}/{p.total}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
        <Card className="space-y-3 p-5 text-sm text-muted">
          <div className="font-semibold text-ink">How it works</div>
          <div>Tap a word to place it, tap it again to send it back, or drag placed words to reorder them.</div>
          <div>After each answer you'll see the correct sentence, pinyin, translation, the grammar point, what was out of place, and any other valid word orders.</div>
          <div>Library words that appear in a sentence earn sentence-usage credit, the hardest skill to master. Locked steps are just a suggestion; you can play any of them.</div>
          <div>+25 XP per correct sentence.</div>
        </Card>
      </div>
    </div>
  );
}
