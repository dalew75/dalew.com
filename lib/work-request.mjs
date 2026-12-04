// The Work With Me request, shared by every way to send one: the web form's Guided and Terminal tabs
// (components/ContactForm.tsx), the SSH app (ssh/server.mjs) and the API that receives them (app/api/contact).
// Questions, choices, limits, answer parsing, the server-side check and the submit call all live here, so the three
// flavors can't drift apart. Plain ESM (no TypeScript) so the SSH app runs it with plain Node.

export const KINDS = ['Automate a chore', 'An app or site', 'An AI assistant', 'Not sure yet'];
export const TIMELINES = ['ASAP', 'This month', 'Exploring'];
export const LIMITS = { need: 2000, name: 80, reach: 120 };
/** Where a request came from. Anything else counts as 'guided'. */
export const VIA = ['guided', 'terminal', 'ssh'];
/** The API refuses (as spam) a request filled in faster than this. */
export const MIN_ELAPSED_MS = 3000;
export const THANKS = "Thanks, I got it. I'll get back to you soon.";

/** @typedef {{ kind: string, need: string, name: string, reach: string, timeline: string }} Answers */
/** @type {Answers} */
export const EMPTY = { kind: '', need: '', name: '', reach: '', timeline: '' };

/**
 * The questions, one at a time (the web Terminal tab and the SSH app ask them in this order; the Guided tab shows the
 * same fields at once). `min` is the shortest answer accepted; `options` are picked by number or by name.
 * @type {{ key: keyof Answers, ask: string, options?: string[], min?: number, max: number, short: string }[]}
 */
export const STEPS = [
  { key: 'kind', ask: 'what do you need help with?', options: KINDS, max: 40, short: '' },
  { key: 'need', ask: "describe it. what's slowing you down?", min: 10, max: LIMITS.need, short: 'a little more, please' },
  { key: 'name', ask: "who's asking? (your name)", min: 1, max: LIMITS.name, short: 'needed so I can reply' },
  { key: 'reach', ask: 'how do I reach you? type your email, phone number or LinkedIn link', min: 5, max: LIMITS.reach, short: 'needed so I can reply', bare: /^(e-?mail|phone( number)?|linked-?in|text|call|sms)$/i, bareHint: 'type the address or number itself, e.g. ann@example.com or 555 123 4567' },
  { key: 'timeline', ask: 'timeline?', options: TIMELINES, max: 40, short: '' },
];

/**
 * One typed answer to one step. Options take a number (1-n) or the option's name.
 * @param {(typeof STEPS)[number]} step
 * @param {string} raw
 * @returns {{ value: string } | { hint: string }}
 */
export function parseAnswer(step, raw) {
  const v = String(raw ?? '').trim();
  if (step.options) {
    const n = Number(v);
    const pick = v && Number.isInteger(n) && n >= 1 && n <= step.options.length ? step.options[n - 1] : step.options.find((o) => o.toLowerCase() === v.toLowerCase());
    return pick ? { value: pick } : { hint: `type 1-${step.options.length}` };
  }
  if (v.length < (step.min || 1)) return { hint: step.short };
  // "email" or "phone" on its own is the kind of contact, not the contact: ask for the detail itself.
  if (step.bare?.test(v)) return { hint: step.bareHint };
  return { value: v.slice(0, step.max) };
}

/** The "send? [Y/n]" answer: 'send', 'restart', or null (ask again). Enter alone sends. */
export function parseConfirm(raw) {
  const v = String(raw ?? '').trim();
  if (v === '' || /^y(es)?$/i.test(v)) return 'send';
  if (/^n(o)?$/i.test(v)) return 'restart';
  return null;
}

/** The first step not yet answered, or STEPS.length when all are. `after` skips steps up to and including it. */
export function nextStep(/** @type {Answers} */ a, after = -1) {
  const i = STEPS.findIndex((s, n) => n > after && !a[s.key]);
  return i === -1 ? STEPS.length : i;
}

/**
 * Sends a request to the API. The same call for the web form (url '/api/contact') and the SSH app (the site's
 * address on the server, with the visitor's IP in `headers`).
 * @param {Answers} a
 * @param {{ via: string, elapsed: number, website?: string, url?: string, headers?: Record<string, string>, fetchImpl?: typeof fetch, timeoutMs?: number }} o
 * @returns {Promise<{ ok: true, message: string } | { ok: false, error: string }>}
 */
export async function submitRequest(a, o) {
  const body = { ...a, kind: a.kind || 'Not sure yet', timeline: a.timeline || 'Exploring', via: o.via, elapsed: Math.round(o.elapsed), website: o.website || '' };
  try {
    const r = await (o.fetchImpl || fetch)(o.url || '/api/contact', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(o.headers || {}) },
      body: JSON.stringify(body),
      // AbortSignal.timeout is missing before Safari/iOS 16: no timeout there rather than a failed send.
      signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(o.timeoutMs || 15000) : undefined,
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) return { ok: false, error: out.error || 'Something went wrong. Please try again.' };
    return { ok: true, message: out.message || 'Thanks, I got it.' };
  } catch {
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }
}

// Control characters out (keeps newlines and tabs in the description), plus invisible and direction-changing
// characters; trimmed and cut to length.
const CTRL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
const CTRL_ML = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g;
export const clean = (/** @type {unknown} */ v, /** @type {number} */ max, multiline = false) =>
  typeof v === 'string' ? v.replace(multiline ? CTRL_ML : CTRL, '').trim().slice(0, max) : '';

/**
 * The API's check of a submitted request (server side). Returns the cleaned request, an error for the visitor, or
 * `spam` (answered like a success so bots learn nothing).
 * @param {Record<string, unknown>} body
 * @returns {{ ok: Answers & { via: string } } | { error: string } | { spam: true }}
 */
export function checkRequest(body) {
  if (typeof body.website === 'string' && body.website.trim()) return { spam: true }; // honeypot
  // Time on the form, measured by the sender (browser performance.now, or the SSH session), so a clock can't matter.
  const elapsed = Number(body.elapsed);
  if (!Number.isFinite(elapsed) || elapsed < MIN_ELAPSED_MS) return { spam: true };
  const need = clean(body.need, LIMITS.need, true);
  const name = clean(body.name, LIMITS.name);
  const reach = clean(body.reach, LIMITS.reach);
  const kind = KINDS.includes(/** @type {string} */ (body.kind)) ? /** @type {string} */ (body.kind) : 'Not sure yet';
  const timeline = TIMELINES.includes(/** @type {string} */ (body.timeline)) ? /** @type {string} */ (body.timeline) : 'Exploring';
  const via = VIA.includes(/** @type {string} */ (body.via)) ? /** @type {string} */ (body.via) : 'guided';
  if (need.length < 10) return { error: 'Tell me a little more about what you need.' };
  if (!name) return { error: 'Please add your name.' };
  if (reach.length < 5) return { error: 'Add an email, phone or profile link so I can reply.' };
  if ((need.match(/https?:\/\//gi) || []).length > 2) return { spam: true };
  return { ok: { kind, need, name, reach, timeline, via } };
}
