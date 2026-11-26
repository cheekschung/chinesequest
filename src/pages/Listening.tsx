import { useState } from 'react';
import { useApp, useScopedWords } from '../store/app';
import { GameSetup, OptionGroup } from '../components/GameSetup';
import { QuizRunner } from '../components/QuizRunner';
import { buildQuiz, buildQuestion, pickSentence, prioritized, type QKind, type Question } from '../lib/questions';
import { updateSettings } from '../lib/db';
import { configureSpeech } from '../lib/speech';

type Dir = 'mixed' | 'hanzi' | 'meaning' | 'type' | 'sentence';
const KINDS: Record<Dir, QKind[]> = {
  mixed: ['listen_hanzi', 'listen_meaning', 'listen_type'],
  hanzi: ['listen_hanzi'],
  meaning: ['listen_meaning'],
  type: ['listen_type'],
  sentence: [],
};

export default function Listening() {
  const { words } = useScopedWords();
  const { words: all, profile } = useApp();
  const [dir, setDir] = useState<Dir>('mixed');
  const [count, setCount] = useState(10);
  const [qs, setQs] = useState<Question[] | null>(null);
  const rate = profile.settings.rate;

  const start = () => {
    const picked = prioritized(words, count * 2);
    let list: Question[] = [];
    if (dir === 'sentence' || dir === 'mixed') {
      const used = new Set<string>();
      const n = dir === 'sentence' ? count : Math.round(count * 0.3);
      for (let i = 0; i < n; i++) {
        const s = pickSentence(picked, 5, used);
        if (!s) break;
        used.add(s.id);
        const q = buildQuestion('listen_sentence', undefined, all, s);
        if (q) list.push(q);
      }
    }
    if (dir !== 'sentence') list = [...buildQuiz(picked, all.length >= 4 ? all : words, KINDS[dir], count - list.length), ...list];
    setQs(list.sort(() => Math.random() - 0.5));
  };

  if (qs) return <QuizRunner mode="listening" questions={qs} label={`Listening ${dir}`} onExit={() => setQs(null)} />;
  return (
    <GameSetup
      title="Listening Challenge"
      zh="听力"
      description="Mandarin text-to-speech. Replay as often as you need, at normal or slow speed (🐌)."
      wordsInScope={words.length}
      count={count}
      onCount={setCount}
      audio
      onStart={start}
      aside={<div>Listening is tracked as its own skill for every word. Rebuilding whole sentences you hear is the closest thing here to real conversation practice.</div>}
    >
      <OptionGroup label="Exercise" value={dir} onChange={setDir} options={[{ value: 'mixed', label: 'Mixed' }, { value: 'hanzi', label: 'Pick the 汉字' }, { value: 'meaning', label: 'Pick the meaning' }, { value: 'type', label: 'Type what you hear' }, { value: 'sentence', label: 'Rebuild the sentence' }]} />
      <div>
        <div className="label mb-2">Normal speed: {rate.toFixed(2)}×</div>
        <input
          type="range"
          min={0.5}
          max={1.2}
          step={0.05}
          value={rate}
          onChange={(e) => {
            const v = Number(e.target.value);
            configureSpeech({ rate: v });
            void updateSettings({ rate: v });
          }}
          className="w-full max-w-xs accent-[rgb(var(--accent))]"
          aria-label="Speech rate"
        />
      </div>
    </GameSetup>
  );
}
