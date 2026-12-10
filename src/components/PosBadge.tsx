import { posInfo, type PosTone } from '../lib/pos';
import { cx } from './ui';

// full class names, so Tailwind doesn't purge them
const TONES: Record<PosTone, string> = { noun: 'pos-noun', verb: 'pos-verb', adj: 'pos-adj', adv: 'pos-adv', other: 'pos-other' };

/** Word type (noun, verb…). Square-cornered and coloured so it doesn't read like the lesson/topic chips. */
export function PosBadge({ pos, className }: { pos?: string; className?: string }) {
  if (!pos?.trim()) return null;
  const { label, zh, tone } = posInfo(pos);
  return (
    <span className={cx('pos-badge', TONES[tone], className)}>
      {label}
      {zh && <span className="font-han font-normal" lang="zh-CN">{zh}</span>}
    </span>
  );
}
