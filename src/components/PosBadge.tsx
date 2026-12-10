import { posInfo, posList, type PosTone } from '../lib/pos';
import { cx } from './ui';

// full class names, so Tailwind doesn't purge them
const TONES: Record<PosTone, string> = { noun: 'pos-noun', verb: 'pos-verb', adj: 'pos-adj', adv: 'pos-adv', other: 'pos-other' };

/** Word type (noun, verb…), one badge per type. Square-cornered so it doesn't read like the lesson/topic chips. */
export function PosBadge({ word, className }: { word: { hanzi: string; pos?: string }; className?: string }) {
  return (
    <>
      {posList(word).map((pos) => {
        const { label, zh, tone } = posInfo(pos);
        return (
          <span key={label} className={cx('pos-badge', TONES[tone], className)}>
            {label}
            {zh && <span className="font-han font-normal" lang="zh-CN">{zh}</span>}
          </span>
        );
      })}
    </>
  );
}
