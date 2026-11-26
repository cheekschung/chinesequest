import { Volume2, Snail } from 'lucide-react';
import { useState } from 'react';
import { segment, syllableTone } from '../lib/pinyin';
import { speak } from '../lib/speech';
import { useAudioReady, useSettings } from '../store/app';
import { cx } from './ui';
import { touchActivity } from '../lib/record';

/** Pinyin, optionally coloured by tone. Falls back to plain text when it can't be segmented. */
export function Pinyin({ text, className, force }: { text: string; className?: string; force?: boolean }) {
  const s = useSettings();
  if (!s.showPinyin && !force) return null;
  if (!s.toneColors) return <span className={className}>{text}</span>;
  // colour word by word so punctuation and spaces survive
  const parts = text.split(/(\s+|[.,!?;:"“”'。，！？：])/);
  return (
    <span className={className}>
      {parts.map((p, i) => {
        if (!p || /^\s+$/.test(p) || /^[.,!?;:"“”。，！？：]$/.test(p)) return <span key={i}>{p}</span>;
        const segs = segment(p);
        if (!segs) return <span key={i}>{p}</span>;
        return (
          <span key={i}>
            {segs.map((sy, j) => (
              <span key={j} className={`tone-${syllableTone(sy)}`}>
                {sy}
              </span>
            ))}
          </span>
        );
      })}
    </span>
  );
}

const SIZES = {
  sm: { md: 'text-2xl', lg: 'text-3xl', xl: 'text-4xl' },
  md: { md: 'text-4xl', lg: 'text-5xl', xl: 'text-6xl' },
  lg: { md: 'text-5xl', lg: 'text-6xl sm:text-7xl', xl: 'text-7xl sm:text-8xl' },
};

export function Hanzi({ text, traditional, size = 'md', className }: { text: string; traditional?: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const s = useSettings();
  return (
    <span className={cx('font-han leading-tight', SIZES[size][s.hanziSize], className)} lang="zh-CN">
      {text}
      {s.showTraditional && traditional && traditional !== text && <span className="ml-2 align-middle text-[0.45em] text-muted">({traditional})</span>}
    </span>
  );
}

export function AudioButton({ text, size = 18, slow, className, label }: { text: string; size?: number; slow?: boolean; className?: string; label?: string }) {
  const ok = useAudioReady();
  const [playing, setPlaying] = useState(false);
  return (
    <button
      type="button"
      className={cx('btn-ghost !rounded-full !p-2.5', playing && 'text-accent', className)}
      onClick={async (e) => {
        e.stopPropagation();
        touchActivity();
        setPlaying(true);
        await speak(text, { slow });
        setPlaying(false);
      }}
      title={ok ? (slow ? 'Play slowly' : 'Play audio') : 'No Chinese voice found on this device'}
      aria-label={label ?? (slow ? 'Play slowly' : 'Play audio')}
    >
      {slow ? <Snail size={size} /> : <Volume2 size={size} />}
    </button>
  );
}

export function NoAudioNotice() {
  const ok = useAudioReady();
  if (ok) return null;
  return (
    <div className="mb-4 rounded-xl border border-warn/40 bg-warn/10 px-4 py-3 text-sm">
      No Mandarin voice was found in this browser, so audio may be silent. Pinyin is shown as a fallback. Chrome, Edge and Safari usually include one; on Windows you can add "Chinese (Simplified)" speech in Settings → Time &amp; language → Speech.
    </div>
  );
}
