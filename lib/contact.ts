// The Work With Me request form: checks, spam guards and the notification to the owner. Server-only.
// Requests reach the owner through the droplet's nats-bridge (same path as the deploy alerts): a `message.received`
// that notification-triage rates and the desktop/phone apps pop up. No email. `ai: false` keeps a visitor's words away
// from AI tagging and summaries (cloud models).

// The questions, limits and the check itself are shared with the web form and the SSH app: lib/work-request.mjs.
export { KINDS, TIMELINES, LIMITS, checkRequest } from './work-request.mjs';

export type Request = { kind: string; need: string; name: string; reach: string; timeline: string; via: string };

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
    text: `${r.need}\n\nTimeline: ${r.timeline}\nReach: ${r.reach}\n(via ${r.via === 'ssh' ? 'ssh dalew.com' : `the ${r.via} form`})`,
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
