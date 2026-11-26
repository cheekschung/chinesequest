import { useState } from 'react';
import { useApp, useScopedWords } from '../store/app';
import { GameSetup, OptionGroup } from '../components/GameSetup';
import { QuizRunner } from '../components/QuizRunner';
import { buildQuiz, prioritized, type QKind, type Question } from '../lib/questions';

type Dir = 'mixed' | 'zh-en' | 'en-zh' | 'zh-py' | 'audio';
const KINDS: Record<Dir, QKind[]> = {
  mixed: ['mc_meaning', 'mc_hanzi', 'mc_pinyin'],
  'zh-en': ['mc_meaning'],
  'en-zh': ['mc_hanzi'],
  'zh-py': ['mc_pinyin'],
  audio: ['listen_hanzi'],
};

export default function MultipleChoice() {
  const { words } = useScopedWords();
  const { words: all } = useApp();
  const [dir, setDir] = useState<Dir>('mixed');
  const [count, setCount] = useState(10);
  const [qs, setQs] = useState<Question[] | null>(null);

  if (qs) return <QuizRunner mode="multiple" questions={qs} label={`Multiple choice ${dir}`} onExit={() => setQs(null)} />;
  return (
    <GameSetup
      title="Multiple Choice"
      zh="选择题"
      description="Fast recognition practice. Pick the right answer from four options. Keys 1–4 answer, Enter continues."
      wordsInScope={words.length}
      count={count}
      onCount={setCount}
      audio={dir === 'audio'}
      onStart={() => setQs(buildQuiz(prioritized(words, count * 2), all.length >= 4 ? all : words, KINDS[dir], count))}
      aside={<div>Multiple choice is recognition, the easiest kind of memory, so it counts less towards mastery than typing or building sentences. It is a great warm-up and a quick way to meet new words.</div>}
    >
      <OptionGroup label="Direction" value={dir} onChange={setDir} options={[{ value: 'mixed', label: 'Mixed' }, { value: 'zh-en', label: '汉字 → English' }, { value: 'en-zh', label: 'English → 汉字' }, { value: 'zh-py', label: '汉字 → Pinyin' }, { value: 'audio', label: '🔊 → 汉字' }]} />
    </GameSetup>
  );
}
