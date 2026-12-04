// Owner admin for the live site: a one-time admin link (/admin/<code>) starts a session and sets two cookies.
// - dw_admin: the session token, HttpOnly; checked against sessions.json and admins.json on every request.
// - dw_ui=1: readable by the page, only to show the Admin tools and skip analytics. It grants nothing.
import { cookies } from 'next/headers';
import { findSession, type Admin } from './data';

export const ADMIN_COOKIE = 'dw_admin';
export const UI_COOKIE = 'dw_ui';
export const CSRF_HEADER = 'x-dalew';

export function currentAdmin(): Admin | null {
  return findSession(cookies().get(ADMIN_COOKIE)?.value);
}

/** A cross-site form or link can't send this header (it would need a CORS preflight, which the site never allows). */
export const hasCsrfHeader = (req: Request) => req.headers.get(CSRF_HEADER) === '1';

// Browsers treat http://localhost as secure, so Secure cookies also work for a local `next start`.
export const secureCookies = () => process.env.NODE_ENV === 'production';
