'use client';
// Owner tools on the live site, shown only when the dw_ui marker cookie is set (by an admin link). The marker grants
// nothing: the API checks the HttpOnly admin cookie. The photo framer is loaded only when Change photo is clicked.
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProjectsPicker from '@/components/ProjectsPicker';

type Stored = { photo: { bytes: number } | null; original: { type: string; bytes: number } | null };
type Lead = { id: string; at: number; kind: string; need: string; name: string; reach: string; timeline: string; via: string; notified?: boolean };

const H = { 'x-dalew': '1' };

const call = async (url: string, init?: RequestInit) => {
  const r = await fetch(url, init);
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(out.error || `Failed (${r.status})`);
  return out;
};

const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const kindOf = (t: string) => t.replace('image/', '').toUpperCase();
const when = (t: number) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export default function AdminTools() {
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [stored, setStored] = useState<Stored | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [showLeads, setShowLeads] = useState(false);
  const [picker, setPicker] = useState(false);
  const closePicker = useCallback(() => setPicker(false), []);

  useEffect(() => setOn(/(?:^|;\s*)dw_ui=1/.test(document.cookie)), []);

  const refresh = useCallback(async () => {
    try {
      setStored(await call('/api/photo'));
      setLeads((await call('/api/contact')).leads);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  if (!on) return null;

  const run = async (what: string, job: () => Promise<boolean>) => {
    setBusy(true);
    setMsg('');
    try {
      if (await job()) {
        setMsg(what);
        router.refresh();
        await refresh();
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
      // 256 px = 2x the 128 px card; the original goes along, kept for admins only.
      const r = await openPhotoFramer({ title: 'Profile photo', size: 256, type: 'image/jpeg', quality: 0.88, withSource: true });
      if (!r) return false;
      const form = new FormData();
      form.append('photo', r.blob, 'photo.jpg');
      if (r.source) form.append('original', r.source, 'original');
      if (r.crop) form.append('crop', JSON.stringify(r.crop));
      await call('/api/photo', { method: 'PUT', body: form, headers: H });
      return true;
    });

  const remove = () =>
    run('Photo removed.', async () => {
      await call('/api/photo', { method: 'DELETE', headers: H });
      return true;
    });

  const signOut = async () => {
    await fetch('/admin/signout', { method: 'POST', headers: H }).catch(() => {});
    setOn(false);
    router.refresh();
  };

  return (
    <div className="admin no-print">
      {picker && <ProjectsPicker onClose={closePicker} onSaved={() => router.refresh()} />}
      {open && (
        <section className="admin-panel" aria-label="Admin">
          <div className="admin-head">
            <span>// admin</span>
            <button type="button" className="admin-x" onClick={() => setOpen(false)} aria-label="Close admin">×</button>
          </div>
          <p className="admin-k">profile photo</p>
          <div className="admin-row">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={change}>Change photo</button>
            <button type="button" className="btn" disabled={busy || !stored?.photo} onClick={remove}>Remove</button>
          </div>
          {stored?.photo && (
            <p className="admin-note">
              {stored.original ? (
                <>
                  Original: {size(stored.original.bytes)} {kindOf(stored.original.type)} ·{' '}
                  <a href="/api/photo/original" target="_blank" rel="noopener">Open original ↗</a>
                </>
              ) : (
                'No original saved (uploaded before originals were kept).'
              )}
            </p>
          )}
          <p className="admin-msg" role="status">{msg}</p>

          <p className="admin-k">projects</p>
          <button type="button" className="admin-link" onClick={() => setPicker(true)}>Pick and order projects…</button>

          <p className="admin-k">work requests</p>
          <button type="button" className="admin-link" aria-expanded={showLeads} onClick={() => setShowLeads(!showLeads)}>
            {leads ? `Requests (${leads.length})` : 'Requests'} {showLeads ? '▴' : '▾'}
          </button>
          {showLeads && (
            <ul className="admin-leads">
              {!leads?.length && <li className="admin-note">None yet.</li>}
              {leads?.map((l) => (
                <li key={l.id}>
                  <div className="admin-lead-top">
                    <b>{l.name}</b> <span>{when(l.at)}</span>
                  </div>
                  <div className="admin-note">
                    {l.kind} · {l.timeline} · reach: {l.reach}
                    {l.notified === false ? ' · not notified' : ''}
                  </div>
                  <p>{l.need}</p>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="admin-out" onClick={signOut}>Sign out of admin</button>
        </section>
      )}
      <button type="button" className="admin-fab" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span aria-hidden="true">●</span> Admin
      </button>
    </div>
  );
}
