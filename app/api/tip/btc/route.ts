// A Bitcoin address for one visitor: POST (so link prefetchers and crawlers don't use up addresses). Derived from the
// server's account public key (lib/tip/btc.ts); the counter lives in DALEW_DATA_DIR, shared by both deploy slots.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir, writeAtomic } from '@/lib/data';
import { pickIndex, receiveAddress, type Counter } from '@/lib/tip/btc';
import { tipConfig } from '@/lib/tip/config';
import { hourlyLimiter, visitorIp } from '@/lib/tip/limit';

export const dynamic = 'force-dynamic';

const COUNTER = 'tip-btc-index.json';
const COOKIE = 'tip_btc';
// New addresses: 3 per visitor and 60 for the whole site an hour; past that, one already handed out is reused.
const overBudget = hourlyLimiter(3, 60);
// Returning-visitor lookups (cookie) have their own budget: a forged cookie could otherwise walk every index ever
// handed out and list all tip addresses.
const lookupsOver = hourlyLimiter(20, 600);
const lastFor = new Map<string, number>();

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

const store = {
  read(): Counter | null {
    try {
      return JSON.parse(readFileSync(join(dataDir(), COUNTER), 'utf8'));
    } catch {
      return null;
    }
  },
  write(c: Counter) {
    writeAtomic(COUNTER, JSON.stringify(c));
  },
};

function cookieValue(req: Request, name: string): string {
  for (const part of (req.headers.get('cookie') || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return '';
}

export async function POST(req: Request) {
  const cfg = tipConfig();
  if (!cfg.btc) return json(404, { error: 'Bitcoin tips are not set up.' });
  const ip = visitorIp(req);
  if (!ip) return json(503, { error: 'Bitcoin tips are unavailable right now.' });

  // The cookie names the key it came from, so a new account key never reuses an old visitor's index.
  const [fp, idx] = cookieValue(req, COOKIE).split('.');
  let cookieIndex = fp === cfg.btc.fingerprint && /^\d{1,9}$/.test(idx || '') ? Number(idx) : null;
  if (cookieIndex !== null && lookupsOver(ip)) cookieIndex = null; // treated as a new visitor (and their budget)
  const { index, fresh } = pickIndex({
    store,
    fingerprint: cfg.btc.fingerprint,
    cookieIndex,
    overBudget: cookieIndex === null && overBudget(ip),
    lastForVisitor: lastFor.get(ip) ?? null,
  });
  if (fresh) {
    lastFor.delete(ip);
    lastFor.set(ip, index);
    for (const key of lastFor.keys()) {
      if (lastFor.size <= 5000) break;
      lastFor.delete(key);
    }
  }
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return json(
    200,
    { address: receiveAddress(cfg.btc, index), network: cfg.network },
    { 'set-cookie': `${COOKIE}=${cfg.btc.fingerprint}.${index}; Path=/api/tip; Max-Age=86400; HttpOnly; SameSite=Strict${secure}` },
  );
}
