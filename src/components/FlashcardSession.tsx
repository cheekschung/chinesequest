// Animated flashcards with Again / Hard / Good / Easy spaced-repetition ratings.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Volume2, Shuffle } from 'lucide-react';
import type { FlashDirection, GameMode, SkillKey, Word } from '../types';
import { recordAnswer, saveSession, touchActivity } from '../lib/record';
import { schedule, type Rating } from '../lib/srs';
import { speak } from '../lib/speech';
import { sfx } from '../lib/sfx';
import { useSettings, useAudioReady, navigate } from '../store/app';
import { Hanzi, Pinyin, AudioButton } from './Hanzi';
import { PosBadge } from './PosBadge';
import { Card, Kbd, ProgressBar, cx, useHotkeys } from './ui';
import { ComboBadge, RoundSummary, type RoundStats } from './QuizRunner';
import { weakestSkill } from '../lib/mastery';

export const DIRECTIONS: { value: FlashDirection; label: string; skill: SkillKey }[] = [
  { value: 'zh-en', label: '汉字 → English', skill: 'meaning' },
  { value: 'en-zh', label: 'English → 汉字', skill: 'recall' },
  { value: 'zh-py', label: '汉字 → Pinyin', skill: 'pinyin' },
  { value: 'py-zh', label: 'Pinyin → 汉字', skill: 'recognition' },
  { value: 'audio-en', label: '🔊 → Meaning', skill: 'listening' },
];

/** For adaptive review: pick the direction that trains the card's weakest self-ratable skill. */
export function adaptiveDirection(w: Word, audioOk: boolean): FlashDirection {
  const weak = weakestSkill(w.progress);
  const map: Partial<Record<SkillKey, FlashDirection>> = { meaning: 'zh-en', recall: 'en-zh', pinyin: 'zh-py', recognition: 'py-zh', listening: audioOk ? 'audio-en' : 'zh-en', sentence: 'en-zh' };
  return map[weak] ?? 'zh-en';
}

function intervalLabel(w: Word, r: Rating): string {
  const s = schedule(w.progress.srs, r);
  if (r === 'again') return 'now';
  return s.interval === 1 ? '1 day' : `${s.interval} days`;
}

interface CardItem {
  w: Word;
  dir: FlashDirection;
  key: string;
  again: number;
}

export function FlashcardSession({ words, direction, mode, label, onExit, onAgain }: { words: Word[]; direction: FlashDirection | 'adaptive'; mode: GameMode; label: string; onExit: () => void; onAgain?: () => void }) {
  const s = useSettings();
  const audioOk = useAudioReady();
  const [queue, setQueue] = useState<CardItem[]>(() => words.map((w, i) => ({ w, dir: direction === 'adaptive' ? adaptiveDirection(w, audioOk) : direction, key: `${w.id}-${i}`, again: 0 })));
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [combo, setCombo] = useState(0);
  const [stats, setStats] = useState<RoundStats>({ correct: 0, total: 0, xp: 0, bestCombo: 0, missed: [], start: Date.now() });
  const [done, setDone] = useState(false);
  const busy = useRef(false);
  const item = queue[i];
  // ratings reveal the latest progress: use the freshest copy of the word for interval previews
  const live = item?.w;

  useEffect(() => {
    setFlipped(false);
    if (item?.dir === 'audio-en' && s.autoAudio) void speak(item.w.hanzi);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.key]);

  const flip = () => {
    if (!item) return;
    sfx('flip');
    touchActivity();
    setFlipped((f) => {
      if (!f && s.autoAudio && item.dir !== 'audio-en') void speak(item.w.hanzi);
      return !f;
    });
  };

  const rate = async (r: Rating) => {
    if (!flipped || busy.current || !item) return;
    busy.current = true;
    const correct = r !== 'again';
    const nextCombo = correct ? combo + 1 : 0;
    setCombo(nextCombo);
    if (nextCombo > 0 && nextCombo % 5 === 0) sfx('combo');
    const skill = DIRECTIONS.find((d) => d.value === item.dir)!.skill;
    const res = await recordAnswer({ mode, wordId: item.w.id, skill, correct, strength: 'self', rating: r, xpKind: 'flashcard', combo: nextCombo, xpScale: r === 'hard' ? 0.6 : 1 });
    const firstSeen = item.again === 0;
    setStats((st) => ({
      ...st,
      correct: st.correct + (correct && firstSeen ? 1 : 0),
      total: st.total + (firstSeen ? 1 : 0),
      xp: st.xp + res.xp,
      bestCombo: Math.max(st.bestCombo, nextCombo),
      missed: !correct && !st.missed.some((m) => m.id === item.w.id) ? [...st.missed, item.w] : st.missed,
    }));
    let q = queue;
    if (r === 'again' && item.again < 3) {
      // repeat within this session, a few cards later
      const pos = Math.min(queue.length, i + 3 + Math.floor(Math.random() * 3));
      q = [...queue.slice(0, pos), { ...item, w: { ...item.w, progress: { ...item.w.progress, srs: schedule(item.w.progress.srs, 'again') } }, key: item.key + 'a', again: item.again + 1 }, ...queue.slice(pos)];
      setQueue(q);
    }
    if (i + 1 < q.length) setI(i + 1);
    else {
      setDone(true);
      await saveSession({ mode, start: stats.start, correct: stats.correct + (correct && firstSeen ? 1 : 0), total: stats.total + (firstSeen ? 1 : 0), xp: stats.xp + res.xp, label });
    }
    busy.current = false;
  };

  const shuffleRest = () => setQueue((q) => [...q.slice(0, i + 1), ...q.slice(i + 1).sort(() => Math.random() - 0.5)]);

  useHotkeys(
    {
      ' ': flip,
      Space: flip,
      Enter: () => (flipped ? rate('good') : flip()),
      '1': () => rate('again'),
      '2': () => rate('hard'),
      '3': () => rate('good'),
      '4': () => rate('easy'),
      r: () => item && speak(item.w.hanzi),
    },
    [item?.key, flipped, combo, queue, i],
  );

  const labels = useMemo(() => (live ? { again: intervalLabel(live, 'again'), hard: intervalLabel(live, 'hard'), good: intervalLabel(live, 'good'), easy: intervalLabel(live, 'easy') } : null), [live]);

  if (done) return <RoundSummary stats={stats} onAgain={onAgain ?? onExit} onExit={() => navigate('/')} />;
  if (!item) return null;
  const w = item.w;

  const front = (() => {
    switch (item.dir) {
      case 'zh-en':
      case 'zh-py':
        return (
          <>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Hanzi text={w.hanzi} traditional={w.traditional} size="lg" />
              <PosBadge word={w} />
            </div>
            {item.dir === 'zh-en' && s.showPinyin && <Pinyin text={w.pinyin} className="mt-3 text-xl" />}
          </>
        );
      case 'en-zh':
        return (
          <>
            <div className="text-3xl font-semibold">{w.definition}</div>
            <div className="mt-3 flex flex-wrap justify-center gap-2"><PosBadge word={w} /></div>
          </>
        );
      case 'py-zh':
        return <Pinyin text={w.pinyin} className="text-5xl font-semibold" force />;
      case 'audio-en':
        return (
          <div className="flex flex-col items-center gap-3">
            <button className="btn-primary !h-20 !w-20 !rounded-full" onClick={(e) => { e.stopPropagation(); speak(w.hanzi); }} aria-label="Play">
              <Volume2 size={32} />
            </button>
            <AudioButton text={w.hanzi} slow />
            {!audioOk && <Pinyin text={w.pinyin} force className="text-xl" />}
          </div>
        );
    }
  })();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-3">
        <button className="btn-ghost !p-2" onClick={onExit} aria-label="Quit">
          <X size={18} />
        </button>
        <ProgressBar value={i / queue.length} height={10} />
        <span className="shrink-0 text-sm tabular-nums text-muted">
          {i + 1}/{queue.length}
        </span>
        <button className="btn-ghost !p-2" onClick={shuffleRest} title="Shuffle remaining cards" aria-label="Shuffle remaining cards">
          <Shuffle size={16} />
        </button>
        <ComboBadge combo={combo} />
      </div>

      <div className="flip-scene">
        <div
          className={cx('flip-card relative h-[340px] cursor-pointer sm:h-[380px]', flipped && 'flipped')}
          onClick={flip}
          role="button"
          tabIndex={0}
          aria-label={flipped ? 'Card back. Press space to flip.' : 'Card front. Press space to reveal the answer.'}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              flip();
            }
          }}
        >
          <Card className="flip-face absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <div className="absolute left-4 top-3 text-xs text-muted">{DIRECTIONS.find((d) => d.value === item.dir)?.label}</div>
            {item.again > 0 && <div className="absolute right-4 top-3 chip bg-warn/15 text-warn">Again</div>}
            {front}
            <div className="absolute bottom-4 text-xs text-muted">
              Click or <Kbd>Space</Kbd> to flip
            </div>
          </Card>
          <Card className="flip-face flip-back absolute inset-0 flex flex-col items-center justify-center overflow-y-auto p-6 text-center">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Hanzi text={w.hanzi} traditional={w.traditional} size="md" />
              <PosBadge word={w} />
            </div>
            <div className="mt-2 flex items-center gap-2">
              <Pinyin text={w.pinyin} className="text-2xl" force />
              <AudioButton text={w.hanzi} size={16} />
            </div>
            <div className="mt-2 text-lg">{w.definition}</div>
            {w.exampleZh && (
              <div className="mt-4 w-full rounded-xl bg-surface2/70 p-3 text-left" onClick={(e) => e.stopPropagation()}>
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
          </Card>
        </div>
      </div>

      <motion.div className="mt-5 grid grid-cols-4 gap-2" animate={{ opacity: flipped ? 1 : 0.35 }}>
        {(
          [
            ['again', 'Again', 'bg-bad/15 text-bad hover:bg-bad/25', '1'],
            ['hard', 'Hard', 'bg-warn/15 text-warn hover:bg-warn/25', '2'],
            ['good', 'Good', 'bg-good/15 text-good hover:bg-good/25', '3'],
            ['easy', 'Easy', 'bg-accent2/15 text-accent2 hover:bg-accent2/25', '4'],
          ] as const
        ).map(([r, text, cls, key]) => (
          <button key={r} disabled={!flipped} onClick={() => rate(r)} className={cx('btn flex-col !gap-0.5 !py-3', cls)}>
            <span>{text}</span>
            <span className="text-[11px] font-normal opacity-80">
              {labels?.[r]} · <span className="opacity-70">{key}</span>
            </span>
          </button>
        ))}
      </motion.div>
    </div>
  );
}
