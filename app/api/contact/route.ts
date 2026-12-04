// The Work With Me form. POST: anyone (with spam guards) sends a request; it is saved to leads.jsonl first, then sent
// to the owner's notification system through the local nats-bridge. GET: admins read the saved requests.
import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/admin';
import { checkRequest, notification, notifyOwner, rateLimited } from '@/lib/contact';
import { bridgeToken, dataDir, markNotified, readLeads, saveLead } from '@/lib/data';

export const dynamic = 'force-dynamic';

const json = (status: number, body: object) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });
const THANKS = { ok: true, message: "Thanks, I got it. I'll get back to you soon." };

export async function POST(req: Request) {
  // JSON only: a plain cross-site form can't send it without a CORS preflight, which this site never allows.
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) return json(415, { error: 'Send JSON.' });
  if (Number(req.headers.get('content-length') || 0) > 16384) return json(413, { error: 'That is too long.' });
  const ip = req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (rateLimited(ip)) return json(429, { error: 'Too many requests from here. Try again in an hour.' });
  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 16384) return json(413, { error: 'That is too long.' });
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
