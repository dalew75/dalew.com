// Admin link: /admin/<code> works once. It starts a session (its own token in the cookie), then goes home. Unknown,
// used, revoked or expired codes get a plain 404. nginx keeps /admin/ out of its access log.
import { NextResponse } from 'next/server';
import { redeemLink } from '@/lib/data';
import { ADMIN_COOKIE, UI_COOKIE, secureCookies } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export function GET(_req: Request, { params }: { params: { code: string } }) {
  const session = redeemLink(params.code);
  if (!session) return new NextResponse('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  const maxAge = Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000));
  // Relative Location: behind nginx the request URL is the slot's 127.0.0.1 address.
  const res = new NextResponse(null, { status: 302, headers: { location: '/', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
  const base = { path: '/', sameSite: 'lax' as const, secure: secureCookies(), maxAge };
  res.cookies.set(ADMIN_COOKIE, session.token, { ...base, httpOnly: true });
  res.cookies.set(UI_COOKIE, '1', { ...base, httpOnly: false });
  return res;
}
