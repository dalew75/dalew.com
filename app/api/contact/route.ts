// The Work With Me form. POST: anyone (with spam guards) sends a request; it is saved to leads.jsonl first, then sent
// to the owner's notification system through the local nats-bridge. GET: admins read the saved requests.
import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/admin';
import { checkRequest, notification, notifyOwner, rateLimited } from '@/lib/contact';
import { THANKS as THANKS_TEXT } from '@/lib/work-request.mjs';
import { bridgeToken, dataDir, leadsBytes, markNotified, readLeads, saveLead } from '@/lib/data';

export const dynamic = 'force-dynamic';

const json = (status: number, body: object) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });
const THANKS = { ok: true, message: THANKS_TEXT };

const MAX_BODY = 16384;
const MAX_LEADS_FILE = 5 * 1024 * 1024; // past this the form pauses (check Admin → Requests, then archive the file)

async function readCapped(req: Request): Promise<string | null> {
  if (Number(req.headers.get('content-length') || 0) > MAX_BODY) return null;
  if (!req.body) return '';
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  return Buffer.concat(parts).toString('utf8');
}

export async function POST(req: Request) {
  // JSON only: a plain cross-site form can't send it without a CORS preflight, which this site never allows.
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json(415, { error: 'Send JSON.' });
  // nginx sets X-Real-IP (droplet nginx/dalew-*); nothing else from the client is trusted. Without it in production,
  // per-visitor limits can't work, so the form stays closed rather than open to floods.
  // DALEW_LOCAL=1: a local 'next start' with no nginx in front (tests).
  const ip = req.headers.get('x-real-ip') || (process.env.NODE_ENV === 'production' && process.env.DALEW_LOCAL !== '1' ? null : 'local');
  if (!ip) return json(503, { error: 'The form is unavailable right now. Please message me on LinkedIn.' });
  if (leadsBytes() > MAX_LEADS_FILE) return json(503, { error: 'The form is unavailable right now. Please message me on LinkedIn.' });
  if (rateLimited(ip)) return json(429, { error: 'Too many requests right now. Please try again in an hour.' });
  let body: Record<string, unknown>;
  try {
    const text = await readCapped(req);
    if (text === null) return json(413, { error: 'That is too long.' });
    body = JSON.parse(text);
  } catch {
    return json(400, { error: 'Something went wrong. Please try again.' });
  }
  if (!body || typeof body !== 'object') return json(400, { error: 'Something went wrong. Please try again.' });
  const checked = checkRequest(body);
  if ('spam' in checked) return json(200, THANKS);
  if ('error' in checked) return json(400, { error: checked.error });

  const token = bridgeToken();
  const lead = saveLead({ ...checked.ok, notified: false });
  if (token) {
    const preview = /preview/.test(dataDir());
    const sent = await notifyOwner(notification(checked.ok, lead.id, preview), token);
    if (sent) markNotified(lead.id);
  }
  return json(200, THANKS);
}

export function GET() {
  if (!currentAdmin()) return json(401, { error: 'Admins only.' });
  return json(200, { leads: readLeads() });
}
