'use client';
// The Work With Me request form: two tabs over the same answers. "Guided" is a short form; "Terminal" asks the same
// questions one at a time like a console. Either one POSTs to /api/contact, which notifies the owner (no email).
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';

const KINDS = ['Automate a chore', 'An app or site', 'An AI assistant', 'Not sure yet'];
const TIMELINES = ['ASAP', 'This month', 'Exploring'];
const LIMITS = { need: 2000, name: 80, reach: 120 };

type Answers = { kind: string; need: string; name: string; reach: string; timeline: string };
type Tab = 'guided' | 'terminal';
const EMPTY: Answers = { kind: '', need: '', name: '', reach: '', timeline: '' };

declare global {
  interface Window { gtag?: (...a: unknown[]) => void }
}

export default function ContactForm() {
  const [tab, setTab] = useState<Tab>('guided');
  const [a, setA] = useState<Answers>(EMPTY);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const [thanks, setThanks] = useState('');
  const started = useRef(0);
  useEffect(() => {
    started.current = performance.now();
  }, []);
  const honey = useRef<HTMLInputElement>(null);
  const tabs = useRef<Record<Tab, HTMLButtonElement | null>>({ guided: null, terminal: null });

  const set = (k: keyof Answers, v: string) => setA((p) => ({ ...p, [k]: v }));

  const send = async (via: Tab) => {
    setError('');
    setState('sending');
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...a, kind: a.kind || 'Not sure yet', timeline: a.timeline || 'Exploring', via, elapsed: Math.round(performance.now() - started.current), website: honey.current?.value || '' }),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || 'Something went wrong. Please try again.');
      setThanks(out.message || 'Thanks, I got it.');
      setState('sent');
      window.gtag?.('event', 'generate_lead', { content_type: 'form', item_id: via });
    } catch (e) {
      setError((e as Error).message);
      setState('idle');
    }
  };

  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next: Tab = tab === 'guided' ? 'terminal' : 'guided';
    setTab(next);
    tabs.current[next]?.focus();
  };

  if (state === 'sent') {
    return (
      <div className="cf cf-done" role="status">
        <p className="cf-ok">✓ {thanks}</p>
        <button type="button" className="btn" onClick={() => { setA(EMPTY); setState('idle'); started.current = performance.now(); }}>Send another</button>
      </div>
    );
  }

  return (
    <div className="cf">
      <div className="cf-tabs" role="tablist" aria-label="Form style" onKeyDown={onTabKey}>
        {(['guided', 'terminal'] as Tab[]).map((t) => (
          <button
            key={t}
            ref={(el) => { tabs.current[t] = el; }}
            type="button"
            role="tab"
            id={`cf-tab-${t}`}
            aria-controls={`cf-panel-${t}`}
            aria-selected={tab === t}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => setTab(t)}
          >
            {t === 'guided' ? 'Guided' : '>_ Terminal'}
          </button>
        ))}
      </div>
      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <input ref={honey} className="cf-hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div role="tabpanel" id={`cf-panel-${tab}`} aria-labelledby={`cf-tab-${tab}`}>
        {tab === 'guided' ? <Guided a={a} set={set} busy={state === 'sending'} onSend={() => send('guided')} /> : <Terminal a={a} set={set} busy={state === 'sending'} onSend={() => send('terminal')} />}
      </div>
      <p className="cf-err" role="alert">{error}</p>
      <p className="cf-note">Goes only to me (Dale). No mailing lists, nothing shared.</p>
    </div>
  );
}

type Props = { a: Answers; set: (k: keyof Answers, v: string) => void; busy: boolean; onSend: () => void };

function Guided({ a, set, busy, onSend }: Props) {
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSend();
  };
  return (
    <form className="cf-guided" onSubmit={submit}>
      <fieldset className="cf-chips">
        <legend>What do you need help with?</legend>
        {KINDS.map((k) => (
          <label key={k} className={a.kind === k ? 'on' : ''}>
            <input type="radio" name="kind" value={k} checked={a.kind === k} onChange={() => set('kind', k)} />
            {k}
          </label>
        ))}
      </fieldset>
      <label className="cf-field">
        <span>Describe it</span>
        <textarea value={a.need} onChange={(e) => set('need', e.target.value)} maxLength={LIMITS.need} rows={5} required minLength={10} placeholder="What's slowing you down? What would 'fixed' look like?" />
      </label>
      <div className="cf-two">
        <label className="cf-field">
          <span>Your name</span>
          <input type="text" value={a.name} onChange={(e) => set('name', e.target.value)} maxLength={LIMITS.name} required autoComplete="name" />
        </label>
        <label className="cf-field">
          <span>How to reach you</span>
          <input type="text" value={a.reach} onChange={(e) => set('reach', e.target.value)} maxLength={LIMITS.reach} required minLength={5} autoComplete="email" placeholder="Email, phone or LinkedIn" />
        </label>
      </div>
      <fieldset className="cf-chips cf-small">
        <legend>Timeline</legend>
        {TIMELINES.map((t) => (
          <label key={t} className={a.timeline === t ? 'on' : ''}>
            <input type="radio" name="timeline" value={t} checked={a.timeline === t} onChange={() => set('timeline', t)} />
            {t}
          </label>
        ))}
      </fieldset>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send to Dale →'}</button>
    </form>
  );
}

// The terminal asks one question at a time. Steps with options take a number or a click.
const STEPS: { key: keyof Answers; ask: string; options?: string[]; min?: number }[] = [
  { key: 'kind', ask: 'what do you need help with?', options: KINDS },
  { key: 'need', ask: "describe it. what's slowing you down?", min: 10 },
  { key: 'name', ask: "who's asking? (your name)", min: 1 },
  { key: 'reach', ask: 'how do I reach you? (email, phone or LinkedIn)', min: 5 },
  { key: 'timeline', ask: 'timeline?', options: TIMELINES },
];

function Terminal({ a, set, busy, onSend }: Props) {
  // Resume at the first unanswered step, so answers typed on the Guided tab carry over.
  const first = STEPS.findIndex((s) => !a[s.key]);
  const [step, setStep] = useState(first === -1 ? STEPS.length : first);
  const [line, setLine] = useState('');
  const [hint, setHint] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    input.current?.focus({ preventScroll: true });
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [step]);

  const cur = STEPS[step];

  const answer = (raw: string) => {
    const v = raw.trim();
    setHint('');
    if (!cur) {
      // Confirm step
      if (v === '' || /^y(es)?$/i.test(v)) onSend();
      else if (/^n(o)?$/i.test(v)) setStep(0);
      else setHint('type y to send, n to start over');
      setLine('');
      return;
    }
    if (cur.options) {
      const n = Number(v);
      const pick = Number.isInteger(n) && n >= 1 && n <= cur.options.length ? cur.options[n - 1] : cur.options.find((o) => o.toLowerCase() === v.toLowerCase());
      if (!pick) return setHint(`type 1-${cur.options.length}, or click one`);
      set(cur.key, pick);
    } else {
      if (v.length < (cur.min || 1)) return setHint(cur.key === 'need' ? 'a little more, please' : 'needed so I can reply');
      set(cur.key, v.slice(0, LIMITS[cur.key as keyof typeof LIMITS] || 2000));
    }
    setLine('');
    // Skip questions already answered (e.g. typed on the Guided tab).
    const next = STEPS.findIndex((s, i) => i > step && !a[s.key]);
    setStep(next === -1 ? STEPS.length : next);
  };

  const back = () => {
    if (step === 0) return;
    setStep(step - 1);
    setLine(a[STEPS[step - 1].key]);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!busy) answer(line);
    } else if (e.key === 'ArrowUp' && !line) {
      e.preventDefault();
      back();
    }
  };

  return (
    <div className="term" onClick={() => input.current?.focus({ preventScroll: true })}>
      <div className="term-log" ref={log} aria-live="polite">
        <p className="term-cmd">$ ./work-with-me</p>
        {STEPS.slice(0, step).map((s) => (
          <div key={s.key}>
            <p className="term-q">&gt; {s.ask}</p>
            <p className="term-a">  {a[s.key]}</p>
          </div>
        ))}
        {cur ? (
          <>
            <p className="term-q">&gt; {cur.ask}</p>
            {cur.options && (
              <div className="term-opts">
                {cur.options.map((o, i) => (
                  <button key={o} type="button" onClick={() => answer(String(i + 1))}>[{i + 1}] {o}</button>
                ))}
              </div>
            )}
          </>
        ) : (
          <p className="term-q">&gt; send? [Y/n]</p>
        )}
        {hint && <p className="term-hint">! {hint}</p>}
      </div>
      <div className="term-in">
        <span aria-hidden="true">$</span>
        <input
          ref={input}
          value={line}
          onChange={(e) => setLine(e.target.value)}
          onKeyDown={onKey}
          aria-label={cur ? cur.ask : 'send? y or n'}
          maxLength={cur?.key === 'need' ? LIMITS.need : 200}
          autoComplete="off"
          spellCheck={cur?.key === 'need'}
          disabled={busy}
        />
        <button type="button" className="term-btn" onClick={back} disabled={step === 0 || busy} aria-label="Back one question">↑ back</button>
        <button type="button" className="term-btn" onClick={() => answer(line)} disabled={busy}>{busy ? '…' : '↵ enter'}</button>
      </div>
    </div>
  );
}
