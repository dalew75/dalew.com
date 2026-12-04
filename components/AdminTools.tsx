'use client';
// Owner tools on the live site, shown only when the dw_ui marker cookie is set (by an admin link). The marker grants
// nothing: the API checks the HttpOnly admin cookie. The photo framer is loaded only when Change photo is clicked.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const send = async (method: 'PUT' | 'DELETE', body?: Blob) => {
  const r = await fetch('/api/photo', { method, body, headers: { 'x-dalew': '1', ...(body ? { 'content-type': body.type } : {}) } });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.error || `Failed (${r.status})`);
};

export default function AdminTools() {
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => setOn(/(?:^|;\s*)dw_ui=1/.test(document.cookie)), []);
  if (!on) return null;

  const run = async (what: string, job: () => Promise<boolean>) => {
    setBusy(true);
    setMsg('');
    try {
      if (await job()) {
        setMsg(what);
        router.refresh();
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const change = () =>
    run('Photo updated.', async () => {
      const { openPhotoFramer } = await import('@/lib/vendor/photo-framer.js');
      const blob: Blob | null = await openPhotoFramer({ title: 'Profile photo', size: 512, type: 'image/jpeg', quality: 0.9 });
      if (!blob) return false;
      await send('PUT', blob);
      return true;
    });

  const remove = () =>
    run('Photo removed.', async () => {
      await send('DELETE');
      return true;
    });

  const signOut = async () => {
    await fetch('/admin/signout', { method: 'POST', headers: { 'x-dalew': '1' } }).catch(() => {});
    setOn(false);
    router.refresh();
  };

  return (
    <div className="admin no-print">
      {open && (
        <section className="admin-panel" aria-label="Admin">
          <div className="admin-head">
            <span>// admin</span>
            <button type="button" className="admin-x" onClick={() => setOpen(false)} aria-label="Close admin">×</button>
          </div>
          <p className="admin-k">profile photo</p>
          <div className="admin-row">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={change}>Change photo</button>
            <button type="button" className="btn" disabled={busy} onClick={remove}>Remove</button>
          </div>
          <p className="admin-msg" role="status">{msg}</p>
          <button type="button" className="admin-out" onClick={signOut}>Sign out of admin</button>
        </section>
      )}
      <button type="button" className="admin-fab" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">●</span> Admin
      </button>
    </div>
  );
}
