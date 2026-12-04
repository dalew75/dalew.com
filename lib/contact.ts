// The Work With Me request form: checks, spam guards and the notification to the owner. Server-only.
// Requests reach the owner through the droplet's nats-bridge (same path as the deploy alerts): a `message.received`
// that notification-triage rates and the desktop/phone apps pop up. No email. `ai: false` keeps a visitor's words away
// from AI tagging and summaries (cloud models).

export const KINDS = ['Automate a chore', 'An app or site', 'An AI assistant', 'Not sure yet'] as const;
export const TIMELINES = ['ASAP', 'This month', 'Exploring'] as const;
export const LIMITS = { need: 2000, name: 80, reach: 120 };

export type Request = { kind: string; need: string; name: string; reach: string; timeline: string; via: string };

// Control characters out (keeps newlines and tabs in the description), trimmed.
const clean = (v: unknown, max: number, multiline = false) =>
  typeof v === 'string'
    ? v
        .replace(multiline ? /[\u0000-\u0008\u000b-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g : /[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '')
        .trim()
        .slice(0, max)
    : '';

/** Checks a submitted form. Returns the cleaned request, or an error for the visitor, or `spam` (answered like a
 *  success so bots learn nothing). */
export function checkRequest(body: Record<string, unknown>): { ok: Request } | { error: string } | { spam: true } {
  if (typeof body.website === 'string' && body.website.trim()) return { spam: true }; // honeypot
  // Time on the form, measured in the browser (performance.now), so a visitor's wrong clock can't matter.
  const elapsed = Number(body.elapsed);
  if (!Number.isFinite(elapsed) || elapsed < 3000) return { spam: true }; // filled in under 3 s
  const need = clean(body.need, LIMITS.need, true);
  const name = clean(body.name, LIMITS.name);
  const reach = clean(body.reach, LIMITS.reach);
  const kind = KINDS.includes(body.kind as (typeof KINDS)[number]) ? (body.kind as string) : 'Not sure yet';
  const timeline = TIMELINES.includes(body.timeline as (typeof TIMELINES)[number]) ? (body.timeline as string) : 'Exploring';
  const via = body.via === 'terminal' ? 'terminal' : 'guided';
  if (need.length < 10) return { error: 'Tell me a little more about what you need.' };
  if (!name) return { error: 'Please add your name.' };
  if (reach.length < 5) return { error: 'Add an email, phone or profile link so I can reply.' };
  if ((need.match(/https?:\/\//gi) || []).length > 2) return { spam: true };
  return { ok: { kind, need, name, reach, timeline, via } };
}

// At most 5 requests per visitor (nginx's X-Real-IP) and 30 for the whole site an hour. Memory only; resets on
// restart, which is fine for a small site. Old visitors are pruned, never all cleared at once.
const hits = new Map<string, number[]>();
let site: number[] = [];
export function rateLimited(ip: string, now = Date.now(), max = 5, siteMax = 30, windowMs = 3600000): boolean {
  site = site.filter((t) => now - t < windowMs);
  const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= max || site.length >= siteMax) {
    hits.set(ip, recent);
    return true;
  }
  recent.push(now);
  site.push(now);
  hits.delete(ip);
  hits.set(ip, recent); // re-insert: Map order = least recently seen first
  for (const key of hits.keys()) {
    if (hits.size <= 5000) break;
    hits.delete(key);
  }
  return false;
}

/** The `message.received` payload for the owner's notification system. */
export function notification(r: Request, id: string, preview: boolean) {
  return {
    platform: 'dalew.com',
    source: 'dalew.com',
    from: r.name,
    title: `${preview ? '[preview] ' : ''}Work request: ${r.kind}`,
    text: `${r.need}\n\nTimeline: ${r.timeline}\nReach: ${r.reach}\n(via the ${r.via} form)`,
    hint: 'urgent',
    ai: false,
    id: `dalew-lead-${id}`,
    timestamp: new Date().toISOString(),
  };
}

/** Sends it to the local nats-bridge. Best effort: false when it fails (the request is saved either way). */
export async function notifyOwner(payload: object, token: string, url = process.env.DALEW_BRIDGE_URL || 'http://127.0.0.1:8080/message.received'): Promise<boolean> {
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}
