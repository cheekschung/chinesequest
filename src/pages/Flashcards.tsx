import { useState } from 'react';
import { useApp, useRoute, useScopedWords } from '../store/app';
import { GameSetup, OptionGroup } from '../components/GameSetup';
import { FlashcardSession, DIRECTIONS } from '../components/FlashcardSession';
import { prioritized } from '../lib/questions';
import { shuffle } from '../lib/scope';
import { isDue } from '../lib/srs';
import { updateSettings } from '../lib/db';
import { Kbd, Toggle } from '../components/ui';
import type { FlashDirection, Word } from '../types';

type Pick = 'smart' | 'new' | 'due' | 'all';

export default function Flashcards() {
  const { words, scope } = useScopedWords();
  const { profile } = useApp();
  const { query } = useRoute();
  const [dir, setDir] = useState<FlashDirection | 'adaptive'>(profile.settings.flashDirection);
  const [pick, setPick] = useState<Pick>(scope === 'new' ? 'all' : 'smart');
  const [count, setCount] = useState(20);
  const [doShuffle, setDoShuffle] = useState(true);
  const [deck, setDeck] = useState<Word[] | null>(null);
  void query;

  const available = (p: Pick) => (p === 'new' ? words.filter((w) => !w.progress.lastStudied) : p === 'due' ? words.filter((w) => isDue(w.progress.srs)) : words);
  const pool = available(pick);

  const start = () => {
    let list: Word[];
    if (pick === 'smart') list = prioritized(pool, count);
    else list = pool.slice(0, pick === 'all' && count >= 999 ? pool.length : count);
    if (pick !== 'smart' && doShuffle) list = shuffle(list);
    setDeck(list);
    if (dir !== 'adaptive') void updateSettings({ flashDirection: dir });
  };

  if (deck) return <FlashcardSession words={deck} direction={dir} mode="flashcards" label={`Flashcards ${dir}`} onExit={() => setDeck(null)} onAgain={() => { setDeck(null); setTimeout(start, 0); }} />;
  return (
    <GameSetup
      title="Flashcards"
      zh="闪卡"
      description="Flip the card, recall the answer, then rate yourself honestly. Your ratings schedule the next review."
      wordsInScope={pool.length}
      minWords={1}
      count={count}
      onCount={setCount}
      counts={[10, 20, 50, 999]}
      audio={dir === 'audio-en'}
      onStart={start}
      aside={
        <div className="space-y-2">
          <div className="font-semibold text-ink">Keyboard</div>
          <div>
            <Kbd>Space</Kbd> flip · <Kbd>1</Kbd> Again · <Kbd>2</Kbd> Hard · <Kbd>3</Kbd> Good · <Kbd>4</Kbd> Easy · <Kbd>R</Kbd> replay audio
          </div>
          <div className="pt-2 font-semibold text-ink">Ratings</div>
          <div>Again repeats the card later in this session. Hard = see it tomorrow, Good = in 3 days, Easy = in 7 days; each later success stretches the gap (14, 30, 60 days).</div>
        </div>
      }
    >
      <OptionGroup label="Direction" value={dir} onChange={setDir} options={[{ value: 'adaptive', label: 'Adaptive' }, ...DIRECTIONS.map((d) => ({ value: d.value, label: d.label }))]} />
      <OptionGroup
        label="Cards"
        value={pick}
        onChange={setPick}
        options={[
          { value: 'smart', label: 'Smart mix' },
          { value: 'new', label: `New (${available('new').length})` },
          { value: 'due', label: `Due (${available('due').length})` },
          { value: 'all', label: 'In order' },
        ]}
      />
      {pick !== 'smart' && <Toggle checked={doShuffle} onChange={setDoShuffle} label="Shuffle cards" />}
    </GameSetup>
  );
}
