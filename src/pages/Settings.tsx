import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Volume2, Moon, Sun, Trash2, RotateCcw } from 'lucide-react';
import { useApp, navigate } from '../store/app';
import { db, updateSettings, resetProgress, factoryReset } from '../lib/db';
import { exportBackup, restoreBackup } from '../lib/backup';
import { download, copyText } from '../lib/importers';
import { chineseVoices, onVoicesChanged, speak, configureSpeech, speechSupported } from '../lib/speech';
import { toast } from '../lib/bus';
import { Card, Confirm, Modal, PageHeader, Segmented, Toggle } from '../components/ui';
import { Avatar } from '../components/Layout';
import { SyncSettings } from '../components/SyncSettings';
import { DIRECTIONS } from '../components/FlashcardSession';
import type { FlashDirection, Settings as S } from '../types';

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-2 font-semibold">{title}</div>
      <div className="divide-y divide-line/60">{children}</div>
    </Card>
  );
}
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

export default function Settings() {
  const { profile, words } = useApp();
  const s = profile.settings;
  const set = (patch: Partial<S>) => void updateSettings(patch);
  const [voices, setVoices] = useState(chineseVoices());
  const [confirm, setConfirm] = useState<null | 'progress' | 'all' | 'samples'>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingRestore, setPendingRestore] = useState<string | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  useEffect(() => onVoicesChanged(() => setVoices(chineseVoices())), []);
  const samples = words.filter((w) => w.isSample).length;

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" zh="设置" subtitle="Everything is saved on this device automatically." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Group title="Profile">
          <Row label="Display name">
            <input className="input !w-48" value={s.name} onChange={(e) => set({ name: e.target.value })} placeholder="Your name" maxLength={30} />
          </Row>
          <Row label="Avatar, frame and theme" hint="Unlock more with coins and boss wins">
            <button className="flex items-center gap-2 text-sm text-accent hover:underline" onClick={() => navigate('/achievements?tab=shop')}>
              <Avatar size={32} /> Customise
            </button>
          </Row>
        </Group>

        <Group title="Appearance">
          <Row label="Theme">
            <Segmented value={s.theme} onChange={(v) => set({ theme: v })} options={[{ value: 'dark', label: <span className="inline-flex items-center gap-1"><Moon size={14} /> Dark</span> }, { value: 'light', label: <span className="inline-flex items-center gap-1"><Sun size={14} /> Light</span> }]} />
          </Row>
          <Row label="Chinese character size">
            <Segmented value={s.hanziSize} onChange={(v) => set({ hanziSize: v })} options={[{ value: 'md', label: 'Medium' }, { value: 'lg', label: 'Large' }, { value: 'xl', label: 'Extra large' }]} />
          </Row>
          <Toggle checked={s.showPinyin} onChange={(v) => set({ showPinyin: v })} label="Show pinyin on prompts" hint="Turn off to test character reading properly. Answers always show pinyin." />
          <Toggle checked={s.toneColors} onChange={(v) => set({ toneColors: v })} label="Tone-coloured pinyin" hint="1 red · 2 orange · 3 green · 4 blue · neutral grey" />
          <Toggle checked={s.showTraditional} onChange={(v) => set({ showTraditional: v })} label="Show traditional characters" hint="When a word has a traditional form" />
          <Toggle checked={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} label="Reduce motion" hint="Turns off confetti and most animations" />
        </Group>

        <Group title="Audio">
          <Toggle checked={s.sound} onChange={(v) => set({ sound: v })} label="Sound effects" />
          <Toggle checked={s.autoAudio} onChange={(v) => set({ autoAudio: v })} label="Play pronunciation automatically" hint="On flashcards and listening prompts" />
          <Row label="Mandarin voice" hint={!speechSupported() ? 'This browser has no speech support' : voices.length ? `${voices.length} Chinese voice(s) found` : 'No Chinese voice found on this device'}>
            <select className="input !w-56" value={s.voiceURI} onChange={(e) => { set({ voiceURI: e.target.value }); configureSpeech({ voiceURI: e.target.value }); }} disabled={!voices.length}>
              <option value="">Best available</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </Row>
          <Row label={`Speaking rate: ${s.rate.toFixed(2)}×`} hint="Slow playback is 60% of this">
            <div className="flex items-center gap-2">
              <input type="range" min={0.5} max={1.2} step={0.05} value={s.rate} onChange={(e) => { const r = Number(e.target.value); set({ rate: r }); configureSpeech({ rate: r }); }} aria-label="Speaking rate" className="accent-[rgb(var(--accent))]" />
              <button className="btn-ghost !p-2" onClick={() => speak('你好，我在学习中文。')} aria-label="Test voice">
                <Volume2 size={16} />
              </button>
            </div>
          </Row>
        </Group>

        <Group title="Study">
          <Row label={`Daily XP goal: ${s.dailyGoal}`} hint="Reaching it gives +100 XP">
            <Segmented value={String(s.dailyGoal)} onChange={(v) => set({ dailyGoal: Number(v) })} options={[50, 100, 150, 250, 400].map((n) => ({ value: String(n), label: String(n) }))} size="sm" />
          </Row>
          <Row label={`New words per day: ${s.newPerDay}`} hint="Used by Daily Review and your study plan">
            <input type="range" min={0} max={40} step={1} value={s.newPerDay} onChange={(e) => set({ newPerDay: Number(e.target.value) })} aria-label="New words per day" className="accent-[rgb(var(--accent))]" />
          </Row>
          <Row label="Default flashcard direction">
            <select className="input !w-48" value={s.flashDirection} onChange={(e) => set({ flashDirection: e.target.value as FlashDirection })}>
              {DIRECTIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </Row>
        </Group>

        <SyncSettings />

        <Group title="Backup & data">
          <Row label="Export full backup" hint="Vocabulary, progress, XP, achievements and settings as JSON">
            <div className="flex gap-2">
              <button className="btn-ghost" onClick={async () => { if (!(await download(`chinesequest-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup(), 'application/json'))) toast('Download was blocked or declined. Use Copy instead.', 'bad'); }}>
                <Download size={16} /> Export
              </button>
              <button className="btn-ghost" onClick={async () => toast((await copyText(await exportBackup())) ? 'Backup copied. Paste it into a note or file to keep it.' : 'Copy was blocked by the browser.', 'good')}>
                Copy
              </button>
            </div>
          </Row>
          <Row label="Restore from backup" hint="Replaces everything on this device">
            <>
              <div className="flex gap-2">
                <button className="btn-ghost" onClick={() => fileRef.current?.click()}>
                  <Upload size={16} /> From file
                </button>
                <button className="btn-ghost" onClick={() => setPasteOpen(true)}>
                  Paste
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) setPendingRestore(await f.text());
                }}
              />
            </>
          </Row>
          {samples > 0 && (
            <Row label={`Remove ${samples} sample words`} hint="Keeps your own words">
              <button className="btn-ghost" onClick={() => setConfirm('samples')}>
                <Trash2 size={16} /> Remove
              </button>
            </Row>
          )}
          <Row label="Reset learning progress" hint="Keeps your words and settings, clears XP, mastery and history">
            <button className="btn-danger" onClick={() => setConfirm('progress')}>
              <RotateCcw size={16} /> Reset
            </button>
          </Row>
          <Row label="Delete all data" hint="Start over with the sample vocabulary">
            <button className="btn-danger" onClick={() => setConfirm('all')}>
              <Trash2 size={16} /> Delete
            </button>
          </Row>
        </Group>

        <Card className="p-5 text-sm text-muted">
          <div className="mb-2 font-semibold text-ink">About your data</div>
          ChineseQuest stores everything in this browser's IndexedDB, so refreshing or closing the tab keeps your progress. Sign in under Sync across devices to share it with your phone and computer. Without signing in, clearing site data erases it, so export a backup now and then.
        </Card>
      </div>

      <Modal open={pasteOpen} onClose={() => setPasteOpen(false)} title="Paste a backup">
        <textarea className="input h-48 font-mono text-xs" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder='{"app":"ChineseQuest", ...}' />
        <div className="mt-3 flex justify-end">
          <button className="btn-primary" disabled={!pasted.trim()} onClick={() => { setPendingRestore(pasted); setPasteOpen(false); setPasted(''); }}>
            Continue
          </button>
        </div>
      </Modal>
      <Confirm
        open={!!pendingRestore}
        title="Restore this backup?"
        body="Everything currently on this device (words, progress, XP, settings) will be replaced by the backup."
        danger
        confirmText="Restore"
        onClose={() => setPendingRestore(null)}
        onConfirm={async () => {
          try {
            const r = await restoreBackup(pendingRestore!);
            toast(`Restored ${r.words} words`, 'good');
          } catch (err) {
            toast((err as Error).message, 'bad');
          }
        }}
      />
      <Confirm
        open={!!confirm}
        title={confirm === 'progress' ? 'Reset all learning progress?' : confirm === 'samples' ? 'Remove sample words?' : 'Delete all data?'}
        body={confirm === 'progress' ? 'XP, levels, achievements, history and every word’s mastery go back to zero. Your vocabulary stays. Consider exporting a backup first.' : confirm === 'samples' ? 'Deletes the built-in sample words and their progress.' : 'Every word, set, statistic and setting will be erased. Consider exporting a backup first.'}
        danger
        confirmText={confirm === 'samples' ? 'Remove' : confirm === 'progress' ? 'Reset progress' : 'Delete everything'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (confirm === 'progress') await resetProgress();
          else if (confirm === 'all') await factoryReset();
          else {
            const ids = words.filter((w) => w.isSample).map((w) => w.id);
            await db.transaction('rw', db.words, db.sets, async () => {
              await db.words.bulkDelete(ids);
              const sets = await db.sets.toArray();
              await db.sets.bulkPut(sets.map((x) => ({ ...x, wordIds: x.wordIds.filter((i) => !ids.includes(i)) })));
            });
          }
          toast('Done', 'good');
        }}
      />
    </div>
  );
}
