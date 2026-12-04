// Sign out of admin: ends the session on the server and clears both cookies. Needs the x-dalew header, so another
// site can't sign the owner out.
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { endSession } from '@/lib/data';
import { ADMIN_COOKIE, UI_COOKIE, hasCsrfHeader } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export function POST(req: Request) {
  if (!hasCsrfHeader(req)) return NextResponse.json({ error: 'Missing header.' }, { status: 403 });
  endSession(cookies().get(ADMIN_COOKIE)?.value);
  const res = NextResponse.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  res.cookies.set(ADMIN_COOKIE, '', { path: '/', maxAge: 0 });
  res.cookies.set(UI_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
