import { useState } from 'react';
import { useApp, useRoute, useScopedWords } from '../store/app';
import { GameSetup, OptionGroup } from '../components/GameSetup';
import { QuizRunner } from '../components/QuizRunner';
import { buildQuiz, prioritized, type QKind, type Question } from '../lib/questions';

type Dir = 'mixed' | 'en-zh' | 'zh-en' | 'en-py' | 'audio' | 'missing';
const KINDS: Record<Dir, QKind[]> = {
  mixed: ['type_hanzi', 'type_english', 'type_pinyin', 'missing_word'],
  'en-zh': ['type_hanzi'],
  'zh-en': ['type_english'],
  'en-py': ['type_pinyin'],
  audio: ['listen_type'],
  missing: ['missing_word'],
};

export default function Typing() {
  const { words } = useScopedWords();
  const { words: all } = useApp();
  const { query } = useRoute();
  const [dir, setDir] = useState<Dir>((query.get('dir') as Dir) in KINDS ? (query.get('dir') as Dir) : 'mixed');
  const [count, setCount] = useState(10);
  const [qs, setQs] = useState<Question[] | null>(null);

  if (qs) return <QuizRunner mode="typing" questions={qs} label={`Typing ${dir}`} onExit={() => setQs(null)} />;
  const pool = dir === 'missing' ? words.filter((w) => w.exampleZh?.includes(w.hanzi)) : words;
  return (
    <GameSetup
      title="Typing Challenge"
      zh="打字挑战"
      description="Active recall: produce the answer yourself. Type 汉字 with a Chinese keyboard, or pinyin with tone marks or numbers (ren4zhen1)."
      wordsInScope={pool.length}
      minWords={1}
      count={count}
      onCount={setCount}
      audio={dir === 'audio'}
      onStart={() => setQs(buildQuiz(prioritized(pool, count * 2), all, KINDS[dir], count))}
      aside={
        <div className="space-y-2">
          <div>Typed answers are the strongest evidence of learning and earn the most XP (+20). Hints are available but halve the XP.</div>
          <div>English answers accept any part of the definition and forgive small typos. Pinyin needs the right tones; if only the tones are off you'll be told so.</div>
        </div>
      }
    >
      <OptionGroup label="Mode" value={dir} onChange={setDir} options={[{ value: 'mixed', label: 'Mixed' }, { value: 'en-zh', label: 'English → Chinese' }, { value: 'zh-en', label: 'Chinese → English' }, { value: 'en-py', label: 'English → Pinyin' }, { value: 'audio', label: '🔊 → Chinese' }, { value: 'missing', label: 'Missing word' }]} />
    </GameSetup>
  );
}
