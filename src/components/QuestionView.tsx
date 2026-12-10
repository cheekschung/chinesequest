// Renders any generated question, checks the answer and shows detailed feedback.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, X, Lightbulb, ArrowRight, Volume2, Snail } from 'lucide-react';
import type { Question } from '../lib/questions';
import { KIND_META } from '../lib/questions';
import type { Word } from '../types';
import { checkChinese, checkEnglish, checkPinyin, diffChars, cleanHanzi } from '../lib/answer';
import { checkOrder } from '../data/sentences';
import { speak } from '../lib/speech';
import { sfx } from '../lib/sfx';
import { useAudioReady, useSettings } from '../store/app';
import { AudioButton, Hanzi, Pinyin } from './Hanzi';
import { PosBadge } from './PosBadge';
import { SentenceTiles, makeTiles, type Tile } from './SentenceTiles';
import { Kbd, cx, useHotkeys } from './ui';
import { segment, stripTones } from '../lib/pinyin';
import { CATEGORY_META } from '../data/sentences';

export interface QResult {
  correct: boolean;
  hintUsed: boolean;
  partial?: boolean;
}

export function WordDetails({ w, showExample = true }: { w: Word; showExample?: boolean }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Hanzi text={w.hanzi} traditional={w.traditional} size="sm" />
        <PosBadge word={w} />
        <Pinyin text={w.pinyin} className="text-lg" force />
        <AudioButton text={w.hanzi} size={16} />
      </div>
      <div className="mt-1 text-ink">{w.definition}</div>
      {showExample && w.exampleZh && (
        <div className="mt-3 rounded-xl bg-surface2/70 p-3">
          <div className="flex items-start gap-2">
            <div className="flex-1">
              <div className="font-han text-lg">{w.exampleZh}</div>
              {w.examplePinyin && <Pinyin text={w.examplePinyin} className="text-sm" />}
              {w.exampleEn && <div className="text-sm text-muted">{w.exampleEn}</div>}
            </div>
            <AudioButton text={w.exampleZh} size={14} />
          </div>
        </div>
      )}
    </div>
  );
}

function ListenPrompt({ text, auto, fallback }: { text: string; auto: boolean; fallback?: string }) {
  const ok = useAudioReady();
  const [playing, setPlaying] = useState(false);
  const play = async (slow = false) => {
    setPlaying(true);
    await speak(text, { slow });
    setPlaying(false);
  };
  useEffect(() => {
    if (auto && ok) void play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-3">
        <button className={cx('btn-primary !h-20 !w-20 !rounded-full', playing && 'animate-pulse')} onClick={() => play()} aria-label="Play audio">
          <Volume2 size={32} />
        </button>
        <button className="btn-ghost !h-12 !w-12 !rounded-full" onClick={() => play(true)} aria-label="Play slowly" title="Slow">
          <Snail size={20} />
        </button>
      </div>
      <div className="text-xs text-muted">
        Replay as often as you like · <Kbd>R</Kbd> replay
      </div>
      {!ok && fallback && (
        <div className="rounded-xl bg-warn/10 px-3 py-2 text-center text-sm">
          Audio unavailable on this device. Read it instead: <Pinyin text={fallback} force className="font-semibold" />
        </div>
      )}
    </div>
  );
}

export function QuestionView({
  q,
  onAnswer,
  onNext,
  fast,
  hideNext,
}: {
  q: Question;
  onAnswer: (r: QResult) => void;
  onNext: () => void;
  fast?: boolean; // speed mode: minimal feedback, auto-advance
  hideNext?: boolean;
}) {
  const s = useSettings();
  const meta = KIND_META[q.kind];
  const w = q.word;
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<(QResult & { verdictText?: string }) | null>(null);
  const [hint, setHint] = useState(0);
  const [placed, setPlaced] = useState<Tile[]>([]);
  const [wrongIdx, setWrongIdx] = useState<number[] | undefined>();
  const inputRef = useRef<HTMLInputElement>(null);
  const tiles = useMemo(() => makeTiles(q.tokens ?? []), [q.key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setPicked(null);
    setTyped('');
    setResult(null);
    setHint(0);
    setWrongIdx(undefined);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, [q.key]);

  const finish = (r: QResult & { verdictText?: string }) => {
    setResult(r);
    sfx(r.correct ? 'correct' : 'wrong');
    onAnswer(r);
    if (fast) setTimeout(onNext, r.correct ? 250 : 900);
  };

  const pick = (id: string) => {
    if (result) return;
    setPicked(id);
    const opt = q.options!.find((o) => o.id === id)!;
    finish({ correct: opt.correct, hintUsed: false });
  };

  const submitTyped = () => {
    if (result || !typed.trim() || !w) return;
    let correct = false;
    let partial = false;
    let verdictText = '';
    if (q.kind === 'type_english') {
      correct = checkEnglish(typed, w.definition);
    } else if (q.kind === 'type_pinyin') {
      const v = checkPinyin(typed, w.pinyin);
      correct = v === 'exact';
      partial = v === 'tones';
      if (partial) verdictText = 'Right syllables, but check the tones.';
    } else {
      const v = checkChinese(typed, w);
      correct = v.verdict === 'exact';
      partial = v.verdict === 'tones';
      if (partial) verdictText = 'Right sounds, wrong tones.';
    }
    finish({ correct, partial, hintUsed: hint > 0, verdictText });
  };

  const submitTiles = () => {
    if (result || !q.sentence) return;
    const res = checkOrder(q.sentence, placed.map((t) => t.text));
    setWrongIdx(res.correct ? [] : res.wrongIdx);
    finish({ correct: res.correct, hintUsed: false });
  };

  useHotkeys(
    {
      '1': () => q.options?.[0] && pick(q.options[0].id),
      '2': () => q.options?.[1] && pick(q.options[1].id),
      '3': () => q.options?.[2] && pick(q.options[2].id),
      '4': () => q.options?.[3] && pick(q.options[3].id),
      Enter: () => (result ? !fast && onNext() : q.tokens && placed.length === tiles.length && submitTiles()),
      r: () => q.audioText && speak(q.audioText),
    },
    [q.key, result, placed, typed],
  );

  // hints for typed answers
  const hintText = (() => {
    if (!w || !hint) return '';
    if (q.kind === 'type_english') return w.definition.split(/[;,]/)[0].slice(0, Math.max(1, hint * 2)) + '…';
    if (q.kind === 'type_pinyin') return `Starts with “${stripTones(segment(w.pinyin)?.[0] ?? w.pinyin.slice(0, 2))}”, ${segment(w.pinyin)?.length ?? '?'} syllable(s)`;
    const chars = Array.from(w.hanzi);
    return hint === 1 ? `${chars.length} character(s), pinyin starts with “${w.pinyin.slice(0, 1)}”` : `First character: ${chars[0]}${chars.length > 1 ? '…' : ''}`;
  })();

  const isTyped = meta.typed;
  const zhAnswer = q.kind === 'type_hanzi' || q.kind === 'listen_type' || q.kind === 'missing_word';
  const showPromptPinyin = s.showPinyin && !['mc_pinyin', 'tone_pick', 'type_pinyin'].includes(q.kind);

  return (
    <div>
      <div className="mb-1 text-center text-xs font-semibold uppercase tracking-wider text-muted">{meta.label}</div>

      {/* ---------- prompt ---------- */}
      <div className="flex min-h-[150px] flex-col items-center justify-center py-4 text-center">
        {(q.kind === 'mc_meaning' || q.kind === 'type_english' || q.kind === 'mc_pinyin') && w && (
          <>
            <Hanzi text={w.hanzi} traditional={w.traditional} size="lg" />
            {showPromptPinyin && <Pinyin text={w.pinyin} className="mt-2 text-xl" />}
          </>
        )}
        {q.kind === 'tone_pick' && w && q.focus && (
          <>
            <div className="font-han text-6xl sm:text-7xl" lang="zh-CN">
              {Array.from(w.hanzi).map((c, i) => (
                <span key={i} className={cx(i === q.focus!.index && 'underline decoration-accent decoration-4 underline-offset-8')}>
                  {c}
                </span>
              ))}
            </div>
            <div className="mt-3 text-sm text-muted">
              {w.definition} · which tone is on the underlined character?
            </div>
            <div className="mt-2">
              <AudioButton text={w.hanzi} />
            </div>
          </>
        )}
        {(q.kind === 'mc_hanzi' || q.kind === 'type_hanzi' || q.kind === 'type_pinyin') && w && (
          <>
            <div className="text-2xl font-semibold sm:text-3xl">{w.definition}</div>
            <div className="mt-2 flex flex-wrap justify-center gap-2"><PosBadge word={w} /></div>
          </>
        )}
        {(q.kind === 'listen_hanzi' || q.kind === 'listen_meaning' || q.kind === 'listen_type') && w && <ListenPrompt text={w.hanzi} auto={s.autoAudio} fallback={w.pinyin} />}
        {q.kind === 'missing_word' && w && (
          <>
            <div className="font-han text-3xl leading-relaxed sm:text-4xl" lang="zh-CN">
              {q.blanked}
            </div>
            {w.exampleEn && <div className="mt-2 text-muted">{w.exampleEn}</div>}
            <div className="mt-1 text-xs text-muted">Missing word means: “{w.definition}”</div>
          </>
        )}
        {q.kind === 'sentence_order' && q.sentence && (
          <>
            <div className="text-xl font-semibold sm:text-2xl">{q.sentence.english}</div>
            <div className="mt-1 text-xs text-muted">{CATEGORY_META[q.sentence.category].label}</div>
          </>
        )}
        {q.kind === 'listen_sentence' && q.sentence && <ListenPrompt text={q.sentence.display} auto={s.autoAudio} fallback={q.sentence.pinyin} />}
      </div>

      {/* ---------- answer ---------- */}
      {q.options && (
        <div className={cx('grid gap-3', q.options.length > 2 && 'sm:grid-cols-2')}>
          {q.options.map((o, i) => {
            const state = !result ? 'idle' : o.correct ? 'right' : picked === o.id ? 'wrong' : 'dim';
            return (
              <motion.button
                key={o.id}
                whileTap={{ scale: 0.97 }}
                onClick={() => pick(o.id)}
                disabled={!!result}
                className={cx(
                  'focus-ring flex min-h-[64px] items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition',
                  state === 'idle' && 'border-line bg-surface hover:border-accent/60 hover:bg-surface2',
                  state === 'right' && 'border-good bg-good/15',
                  state === 'wrong' && 'shake border-bad bg-bad/15',
                  state === 'dim' && 'border-line opacity-50',
                )}
              >
                <Kbd>{i + 1}</Kbd>
                <span className={cx('flex-1', o.hanzi ? 'font-han text-2xl' : o.pinyin ? 'text-lg' : 'text-base')}>{o.pinyin ? <Pinyin text={o.label} force /> : o.label}</span>
                {state === 'right' && <Check className="text-good" size={20} />}
                {state === 'wrong' && <X className="text-bad" size={20} />}
              </motion.button>
            );
          })}
        </div>
      )}

      {isTyped && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (result) onNext();
            else submitTyped();
          }}
        >
          <div className="flex gap-2">
            <input
              ref={inputRef}
              className={cx('input !py-3.5 text-lg', zhAnswer && 'font-han', result && (result.correct ? '!border-good' : '!border-bad'))}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              readOnly={!!result}
              placeholder={q.kind === 'type_english' ? 'Type the English meaning' : q.kind === 'type_pinyin' ? 'Pinyin with tones: rènzhēn or ren4zhen1' : 'Type 汉字, or pinyin with tones (ren4zhen1)'}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              lang={zhAnswer ? 'zh-CN' : 'en'}
              aria-label="Your answer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.nativeEvent as KeyboardEvent).isComposing) e.stopPropagation();
              }}
            />
            {!result && (
              <button className="btn-primary" type="submit" disabled={!typed.trim()}>
                Check
              </button>
            )}
          </div>
          {!result && !fast && (
            <div className="mt-2 flex items-center justify-between text-xs text-muted">
              <button type="button" className="inline-flex items-center gap-1 hover:text-warn disabled:opacity-40" disabled={hint >= 2} onClick={() => setHint((h) => h + 1)}>
                <Lightbulb size={14} /> Hint {hint > 0 ? `(${hint}/2)` : ''} · halves XP
              </button>
              <span>Tone numbers 1–5 work: ni3hao3</span>
            </div>
          )}
          {hint > 0 && !result && <div className="mt-2 rounded-lg bg-warn/10 px-3 py-2 text-sm">💡 {hintText}</div>}
        </form>
      )}

      {q.tokens && (
        <div>
          <SentenceTiles tiles={tiles} disabled={!!result} wrongIdx={wrongIdx} onChange={setPlaced} />
          {!result && (
            <div className="mt-4 flex justify-center">
              <button className="btn-primary" disabled={placed.length !== tiles.length} onClick={submitTiles}>
                Check sentence
              </button>
            </div>
          )}
        </div>
      )}

      {/* ---------- feedback ---------- */}
      {result && !fast && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cx('mt-5 rounded-2xl border p-4', result.correct ? 'border-good/50 bg-good/5' : 'border-bad/50 bg-bad/5')}>
          <div className={cx('mb-3 flex items-center gap-2 font-semibold', result.correct ? 'text-good' : 'text-bad')}>
            {result.correct ? <Check size={18} /> : <X size={18} />}
            {result.correct ? (result.hintUsed ? 'Correct (with a hint)' : 'Correct!') : result.verdictText || 'Not quite'}
          </div>
          {!result.correct && isTyped && w && typed && zhAnswer && /[㐀-鿿]/.test(typed) && (
            <div className="mb-3 text-sm">
              You typed <span className="font-han text-lg">{typed}</span>. Correct:{' '}
              <span className="font-han text-lg">
                {diffChars(cleanHanzi(typed), w.hanzi).map((d, i) => (
                  <span key={i} className={d.ok ? 'text-good' : 'text-bad underline'}>
                    {d.ch}
                  </span>
                ))}
              </span>
            </div>
          )}
          {!result.correct && isTyped && typed && !(zhAnswer && /[㐀-鿿]/.test(typed)) && (
            <div className="mb-3 text-sm">
              You typed <span className="font-semibold">{typed}</span>.
            </div>
          )}
          {q.sentence ? (
            <SentenceFeedback q={q} correct={result.correct} placed={placed.map((t) => t.text)} />
          ) : (
            w && <WordDetails w={w} />
          )}
          {!hideNext && (
            <div className="mt-4 flex justify-end">
              <button className="btn-primary" onClick={onNext} autoFocus>
                Continue <ArrowRight size={16} /> <span className="hidden opacity-70 sm:inline">(Enter)</span>
              </button>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}

export function SentenceFeedback({ q, correct, placed }: { q: Question; correct: boolean; placed: string[] }) {
  const s = q.sentence!;
  const res = checkOrder(s, placed);
  const usedAlt = correct && res.closest.join('') !== s.tokens.join('');
  const shown = correct ? placed.join('') : s.tokens.join('');
  const others = [s.tokens, ...(s.alternatives ?? [])].filter((o) => o.join('') !== shown);
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <div className="font-han text-2xl">{usedAlt ? placed.join('') + s.display.slice(-1) : s.display}</div>
          <Pinyin text={s.pinyin} force className="text-sm" />
          <div className="text-sm text-muted">{s.english}</div>
        </div>
        <AudioButton text={s.display} />
      </div>
      {!correct && (
        <div className="rounded-xl bg-bad/10 p-3 text-sm">
          <div className="font-semibold text-bad">What went wrong</div>
          <div className="mt-1">
            You built <span className="font-han">{placed.join('')}</span>. {res.wrongIdx.length} word{res.wrongIdx.length === 1 ? ' is' : 's are'} out of place:{' '}
            {res.wrongIdx.map((i) => (
              <span key={i} className="font-han mx-0.5 rounded bg-bad/20 px-1">
                {placed[i]}
              </span>
            ))}
            .
          </div>
          {s.pitfall && <div className="mt-1">💡 {s.pitfall}</div>}
        </div>
      )}
      <div className="rounded-xl bg-surface2/70 p-3 text-sm">
        <div className="font-semibold">Grammar: {CATEGORY_META[s.category].label} <span className="font-han font-normal text-muted">{CATEGORY_META[s.category].zh}</span></div>
        <div className="mt-1 text-muted">{s.grammar}</div>
      </div>
      {others.length > 0 && (
        <div className="rounded-xl bg-accent/10 p-3 text-sm">
          <div className="font-semibold">Also correct</div>
          {others.map((o, i) => (
            <div key={i} className="font-han text-lg">
              {o.join('')}
            </div>
          ))}
          {s.altNote && <div className="mt-1 text-muted">{s.altNote}</div>}
        </div>
      )}
    </div>
  );
}
