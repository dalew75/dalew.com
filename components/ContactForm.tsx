'use client';
// The Work With Me request form: two tabs over the same answers. "Guided" is a short form; "Terminal" asks the same
// questions one at a time like a console (as `ssh dalew.com` does). A third tab, "SSH", shows how to reach the SSH app
// (only when the page passes the command, i.e. the build has DALEW_SSH_COMMAND set). All of them send through submitRequest in
// lib/work-request.mjs to /api/contact, which notifies the owner (no email).
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
// Questions, choices, limits, parsing and the submit call are shared with the SSH app and the API.
import { EMPTY, KINDS, LIMITS, STEPS, TIMELINES, nextStep, parseAnswer, parseConfirm, submitRequest } from '@/lib/work-request.mjs';

type Answers = typeof EMPTY;
type Tab = 'guided' | 'terminal' | 'ssh';
const LABEL: Record<Tab, string> = { guided: 'Guided', terminal: '>_ Terminal', ssh: '$ ssh' };

declare global {
  interface Window { gtag?: (...a: unknown[]) => void }
}

export default function ContactForm({ ssh = '' }: { ssh?: string }) {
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
  const tabs = useRef<Record<Tab, HTMLButtonElement | null>>({ guided: null, terminal: null, ssh: null });

  const set = (k: keyof Answers, v: string) => setA((p) => ({ ...p, [k]: v }));

  const order: Tab[] = ssh ? ['guided', 'terminal', 'ssh'] : ['guided', 'terminal'];

  const send = async (via: 'guided' | 'terminal') => {
    setError('');
    setState('sending');
    const out = await submitRequest(a, { via, elapsed: performance.now() - started.current, website: honey.current?.value || '' });
    if (!out.ok) {
      setError(out.error);
      setState('idle');
      return;
    }
    setThanks(out.message);
    setState('sent');
    window.gtag?.('event', 'generate_lead', { content_type: 'form', item_id: via });
  };

  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = order.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : -1);
    const next = order[(i + order.length) % order.length];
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
        {order.map((t) => (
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
            {LABEL[t]}
          </button>
        ))}
      </div>
      {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
      <input ref={honey} className="cf-hp" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div role="tabpanel" id={`cf-panel-${tab}`} aria-labelledby={`cf-tab-${tab}`}>
        {tab === 'guided' && <Guided a={a} set={set} busy={state === 'sending'} onSend={() => send('guided')} />}
        {tab === 'terminal' && <Terminal a={a} set={set} busy={state === 'sending'} onSend={() => send('terminal')} />}
        {tab === 'ssh' && <Ssh command={ssh} />}
      </div>
      <p className="cf-err" role="alert">{error}</p>
      <p className="cf-note">Goes only to me (Dale). No mailing lists, nothing shared.</p>
    </div>
  );
}

// How to reach the same questions from a real terminal (ssh/server.mjs). Sends nothing itself.
function Ssh({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* no clipboard access: the command is still there to select */
    }
  };
  return (
    <div className="cf-sshtab">
      <div className="cf-sshcmd">
        <code><span aria-hidden="true">$ </span>{command}</code>
        <button type="button" className="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <ol>
        <li>Open a terminal: Terminal on a Mac, PowerShell on Windows, any shell on Linux.</li>
        <li>Paste the command and press Enter. Any user name works, no password or key needed.</li>
        <li>The first time, type <code>yes</code> to trust the server.</li>
        <li>Type <code>work-with-me</code>: the same questions as here, sent to the same inbox. <code>help</code> lists the rest (<code>about</code>, <code>now</code>, <code>projects</code>, <code>links</code>).</li>
      </ol>
      <p className="cf-sshnote">It&apos;s a small app, not a shell: nothing runs on your computer and nothing else is reachable.</p>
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

// The terminal asks one question at a time (STEPS). Steps with options take a number or a click.
function Terminal({ a, set, busy, onSend }: Props) {
  // Resume at the first unanswered step, so answers typed on the Guided tab carry over.
  const [step, setStep] = useState(() => nextStep(a));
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
    setHint('');
    if (!cur) {
      // Confirm step
      const c = parseConfirm(raw);
      if (c === 'send') onSend();
      else if (c === 'restart') setStep(0);
      else setHint('type y to send, n to start over');
      setLine('');
      return;
    }
    const out = parseAnswer(cur, raw);
    if ('hint' in out) return setHint(cur.options ? `${out.hint}, or click one` : out.hint);
    set(cur.key, out.value);
    setLine('');
    // Skip questions already answered (e.g. typed on the Guided tab).
    setStep(nextStep({ ...a, [cur.key]: out.value }, step));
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
          maxLength={cur && !cur.options ? cur.max : 200}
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
