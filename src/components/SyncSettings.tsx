import { useEffect, useState, type FormEvent } from 'react';
import { runSync, showAccount, signInAndSync, signOutOfSync, useSyncStatus } from '../lib/sync/auto';
import { Card } from './ui';

export function SyncSettings() {
  const { email, busy, last, error } = useSyncStatus();
  const [form, setForm] = useState({ email: '', password: '' });
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);

  useEffect(() => void showAccount(), []);

  const submit = async (create: boolean) => {
    setWorking(true);
    setMessage('');
    try {
      const done = await signInAndSync(form.email.trim(), form.password, create);
      if (!done) setMessage('Check your email to confirm the account, then come back and sign in.');
      else setForm({ email: '', password: '' });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setWorking(false);
    }
  };

  return (
    <Card className="p-5">
      <div className="mb-2 font-semibold">Sync across devices</div>
      {email ? (
        <div className="space-y-3">
          <div className="text-sm">Signed in as {email}</div>
          <div className={error ? 'text-xs text-bad' : 'text-xs text-muted'} role="status">
            {busy ? 'Syncing…' : error ? `Sync failed: ${error}. Your progress is still saved on this device.` : last ? `Last synced ${new Date(last).toLocaleTimeString()}` : 'Waiting to sync'}
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost" disabled={busy} onClick={() => void runSync()}>Sync now</button>
            <button className="btn-ghost" onClick={() => void signOutOfSync()}>Sign out</button>
          </div>
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); void submit(false); }}>
          <div className="text-xs text-muted">Sign in with the same account on each device to keep your progress together.</div>
          <input className="input" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="input" type="password" required minLength={8} autoComplete="current-password" placeholder="Password (8+ characters)" aria-label="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="flex gap-2">
            <button className="btn-primary" type="submit" disabled={working}>Sign in</button>
            <button className="btn-ghost" type="button" disabled={working} onClick={(e) => e.currentTarget.form!.reportValidity() && void submit(true)}>Create account</button>
          </div>
          {(message || error) && <div className="text-xs text-bad" role="alert">{message || error}</div>}
        </form>
      )}
    </Card>
  );
}
