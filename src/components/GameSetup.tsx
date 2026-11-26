import type { ReactNode } from 'react';
import { Play } from 'lucide-react';
import { Card, EmptyState, PageHeader, Segmented } from './ui';
import { ScopePicker } from './ScopePicker';
import { NoAudioNotice } from './Hanzi';

export function GameSetup({
  title,
  zh,
  description,
  wordsInScope,
  minWords = 4,
  children,
  onStart,
  startLabel = 'Start',
  audio,
  count,
  onCount,
  counts = [10, 20, 30],
  aside,
}: {
  title: string;
  zh?: string;
  description: ReactNode;
  wordsInScope: number;
  minWords?: number;
  children?: ReactNode;
  onStart: () => void;
  startLabel?: string;
  audio?: boolean;
  count?: number;
  onCount?: (n: number) => void;
  counts?: number[];
  aside?: ReactNode;
}) {
  return (
    <div>
      <PageHeader title={title} zh={zh} subtitle={description} right={<ScopePicker />} />
      {audio && <NoAudioNotice />}
      {wordsInScope < minWords ? (
        <EmptyState
          icon="🗂️"
          title={wordsInScope === 0 ? 'No words in this selection' : `This game needs at least ${minWords} words`}
          body={`The current study selection has ${wordsInScope} word${wordsInScope === 1 ? '' : 's'}. Pick a bigger set above, or add words in the Library.`}
          action={
            <a className="btn-primary" href="#/library">
              Open Library
            </a>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="p-5 lg:col-span-2">
            <div className="space-y-5">
              {children}
              {count !== undefined && onCount && (
                <div>
                  <div className="label mb-2">Questions</div>
                  <Segmented value={String(count)} onChange={(v) => onCount(Number(v))} options={counts.map((c) => ({ value: String(c), label: String(c) }))} />
                </div>
              )}
              <button className="btn-primary w-full !py-3.5 text-base sm:w-auto" onClick={onStart} autoFocus>
                <Play size={18} /> {startLabel}
              </button>
            </div>
          </Card>
          <Card className="p-5 text-sm text-muted">{aside ?? <div>{wordsInScope} words in this selection. Words you find hard come up more often, and every answer updates your mastery and review schedule.</div>}</Card>
        </div>
      )}
    </div>
  );
}

export function OptionGroup<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <div className="label mb-2">{label}</div>
      <Segmented value={value} onChange={onChange} options={options} />
    </div>
  );
}
