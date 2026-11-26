// Drag-and-drop (or tap) sentence tiles. Tap a tile to place it, tap a placed tile to send it back,
// drag placed tiles to reorder. Works with mouse, touch and keyboard.
import { useEffect, useState } from 'react';
import { Reorder } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { cx } from './ui';

export interface Tile {
  id: string;
  text: string;
}

export function makeTiles(tokens: string[]): Tile[] {
  return tokens.map((t, i) => ({ id: `t${i}-${t}`, text: t }));
}

export function SentenceTiles({
  tiles,
  disabled,
  wrongIdx,
  onChange,
}: {
  tiles: Tile[];
  disabled?: boolean;
  wrongIdx?: number[];
  onChange: (placed: Tile[]) => void;
}) {
  const [placed, setPlaced] = useState<Tile[]>([]);
  const [dragOver, setDragOver] = useState(false);
  useEffect(() => setPlaced([]), [tiles]);
  useEffect(() => onChange(placed), [placed]); // eslint-disable-line react-hooks/exhaustive-deps

  const pool = tiles.filter((t) => !placed.some((p) => p.id === t.id));
  const place = (t: Tile) => !disabled && setPlaced((p) => [...p, t]);
  const remove = (t: Tile) => !disabled && setPlaced((p) => p.filter((x) => x.id !== t.id));

  return (
    <div>
      <div
        className={cx('relative min-h-[76px] rounded-2xl border-2 border-dashed p-3 transition', dragOver ? 'border-accent bg-accent/5' : 'border-line', disabled && 'opacity-95')}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const id = e.dataTransfer.getData('text/tile');
          const t = tiles.find((x) => x.id === id);
          if (t && !placed.some((p) => p.id === id)) place(t);
        }}
        aria-label="Your sentence"
      >
        {placed.length === 0 && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted">Tap or drag words here in the right order</div>}
        <Reorder.Group axis="x" values={placed} onReorder={disabled ? () => {} : setPlaced} className="flex flex-wrap gap-2" as="div">
          {placed.map((t, i) => (
            <Reorder.Item key={t.id} value={t} as="div" dragListener={!disabled} className="touch-none">
              <button
                type="button"
                onClick={() => remove(t)}
                className={cx(
                  'font-han focus-ring rounded-xl border px-3.5 py-2 text-xl shadow-sm transition',
                  wrongIdx?.includes(i) ? 'border-bad bg-bad/15 text-bad' : wrongIdx ? 'border-good bg-good/15' : 'border-accent/50 bg-accent/10 hover:bg-accent/20',
                )}
                aria-label={`${t.text}, position ${i + 1}. Tap to remove.`}
              >
                {t.text}
              </button>
            </Reorder.Item>
          ))}
        </Reorder.Group>
      </div>
      <div className="mt-4 flex min-h-[52px] flex-wrap justify-center gap-2">
        {pool.map((t) => (
          <button
            key={t.id}
            type="button"
            draggable={!disabled}
            onDragStart={(e) => e.dataTransfer.setData('text/tile', t.id)}
            onClick={() => place(t)}
            disabled={disabled}
            className="font-han focus-ring rounded-xl border border-line bg-surface2 px-3.5 py-2 text-xl shadow-sm transition hover:-translate-y-0.5 hover:border-accent/60"
          >
            {t.text}
          </button>
        ))}
      </div>
      {placed.length > 0 && !disabled && (
        <div className="mt-2 text-center">
          <button className="text-xs text-muted hover:text-ink" onClick={() => setPlaced([])}>
            <RotateCcw size={12} className="mr-1 inline" /> Clear
          </button>
        </div>
      )}
    </div>
  );
}
