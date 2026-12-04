'use client';
// Admin → Projects: tick which of the owner's projects the site shows and drag them into order (↑/↓ buttons too).
// The list comes from scripts/projects-sync (the owner's projects folder + project map); Save writes projects.json.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';

type Item = { key: string; name: string; icon?: string; desc: string; area: string; status: string; url?: string | null; updated?: string | null; thumb?: boolean };

const STATUS: Record<string, string> = { public: 'live', running: 'running', tool: 'in use', prototype: 'prototype', stale: 'on hold' };

export default function ProjectsPicker({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [order, setOrder] = useState<string[]>([]);
  const [filter, setFilter] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [synced, setSynced] = useState<number | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/projects')
      .then((r) => r.json().then((j) => (r.ok ? j : Promise.reject(new Error(j.error || 'Failed')))))
      .then((j) => {
        setItems(j.items);
        setOrder(j.order);
        setSynced(j.generatedAt);
      })
      .catch((e) => setMsg((e as Error).message));
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const byKey = useMemo(() => new Map((items || []).map((i) => [i.key, i])), [items]);
  const rest = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (items || [])
      .filter((i) => !order.includes(i.key))
      .filter((i) => !f || `${i.name} ${i.key} ${i.desc} ${i.area}`.toLowerCase().includes(f))
      .sort((a, b) => (b.updated || '').localeCompare(a.updated || '') || a.name.localeCompare(b.name));
  }, [items, order, filter]);

  const toggle = (key: string) => setOrder((o) => (o.includes(key) ? o.filter((k) => k !== key) : [...o, key]));
  const move = (key: string, by: number) =>
    setOrder((o) => {
      const i = o.indexOf(key), j = i + by;
      if (i < 0 || j < 0 || j >= o.length) return o;
      const n = [...o];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  // Pointer drag (mouse, touch, pen) on the ⠿ handle: move the item to whichever row is under the pointer.
  const onHandleDown = (key: string) => (e: RPointerEvent) => {
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragging(key);
  };
  const onHandleMove = (e: RPointerEvent) => {
    if (!dragging || !listRef.current) return;
    const rows = [...listRef.current.querySelectorAll<HTMLElement>('li[data-key]')];
    const over = rows.find((r) => {
      const b = r.getBoundingClientRect();
      return e.clientY >= b.top && e.clientY <= b.bottom;
    });
    const target = over?.dataset.key;
    if (!target || target === dragging) return;
    setOrder((o) => {
      const n = o.filter((k) => k !== dragging);
      n.splice(o.indexOf(target), 0, dragging);
      return n;
    });
  };
  const onHandleUp = () => setDragging(null);

  const save = async () => {
    setBusy(true);
    setMsg('');
    try {
      const r = await fetch('/api/projects', { method: 'PUT', headers: { 'x-dalew': '1', 'content-type': 'application/json' }, body: JSON.stringify({ order }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Failed (${r.status})`);
      setOrder(j.order);
      setMsg(`Saved: ${j.order.length} projects shown.`);
      onSaved();
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const row = (i: Item) => (
    <span className="pp-text">
      <b>{i.icon ? `${i.icon} ` : ''}{i.name}</b>
      <span className="pp-meta">
        {i.area} · {STATUS[i.status] || i.status}
        {i.updated ? ` · ${i.updated}` : ''}
        {i.url ? ' · live site' : ''}
        {i.thumb ? ' · 🖼' : ''}
      </span>
      <span className="pp-desc">{i.desc}</span>
    </span>
  );

  return (
    <div className="pp-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pp" role="dialog" aria-modal="true" aria-labelledby="pp-t" tabIndex={-1} ref={dialog}>
        <div className="pp-head">
          <h2 id="pp-t">Projects on the site</h2>
          <button type="button" className="admin-x" onClick={onClose} aria-label="Close">×</button>
        </div>
        {items === null ? (
          <p className="admin-note">{msg || 'Loading…'}</p>
        ) : items.length === 0 ? (
          <p className="admin-note">No project list yet. On the workstation run <code>scripts/projects-sync</code>.</p>
        ) : (
          <div className="pp-body">
            <p className="pp-k">Shown, in this order (first 3 are on the home page). Drag ⠿ or use ↑ ↓.</p>
            <ol className="pp-list" ref={listRef} onPointerMove={onHandleMove} onPointerUp={onHandleUp} onPointerCancel={onHandleUp}>
              {order.map((key, n) => {
                const i = byKey.get(key);
                if (!i) return null;
                return (
                  <li key={key} data-key={key} className={dragging === key ? 'drag' : ''}>
                    <button type="button" className="pp-handle" aria-label={`Drag ${i.name}`} onPointerDown={onHandleDown(key)}>⠿</button>
                    <input type="checkbox" checked onChange={() => toggle(key)} aria-label={`Show ${i.name}`} />
                    <span className="pp-n">{n + 1}</span>
                    {row(i)}
                    <span className="pp-moves">
                      <button type="button" onClick={() => move(key, -1)} disabled={n === 0} aria-label={`Move ${i.name} up`}>↑</button>
                      <button type="button" onClick={() => move(key, 1)} disabled={n === order.length - 1} aria-label={`Move ${i.name} down`}>↓</button>
                    </span>
                  </li>
                );
              })}
              {!order.length && <li className="admin-note">Nothing ticked: the site shows no projects.</li>}
            </ol>
            <p className="pp-k">All projects ({rest.length}), newest first</p>
            <input className="pp-filter" type="search" placeholder="Filter by name, area or words" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter projects" />
            <ul className="pp-list pp-rest">
              {rest.map((i) => (
                <li key={i.key}>
                  <label>
                    <input type="checkbox" checked={false} onChange={() => toggle(i.key)} />
                    {row(i)}
                  </label>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="pp-foot">
          <span className="admin-note">{msg || (synced ? `List synced ${new Date(synced).toLocaleString()}` : '')}</span>
          <button type="button" className="btn" onClick={onClose}>Close</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={busy || !items?.length}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </div>
    </div>
  );
}
