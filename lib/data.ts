// Live data that changes without a deploy: the profile photo and the admin links. It lives in DALEW_DATA_DIR
// (/home/dale/data/dalew on the server, shared by both deploy slots; a separate dir for the preview), never in the
// repo. Locally it defaults to ./.data (gitignored). Server-only.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const dataDir = () => resolve(process.env.DALEW_DATA_DIR || join(process.cwd(), '.data'));
const file = (name: string) => join(dataDir(), name);

function readJson<T>(name: string): T | null {
  try {
    return JSON.parse(readFileSync(file(name), 'utf8')) as T;
  } catch {
    return null;
  }
}

/** Atomic write (unique tmp file, then rename), file 600 in a 700 dir. Both slots share the dir, so tmp names differ. */
export function writeAtomic(name: string, data: string | Buffer) {
  const dir = dataDir();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = `${file(name)}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  writeFileSync(tmp, data, { mode: 0o600 });
  renameSync(tmp, file(name));
}

// ---------- Photo ----------
// One file, photo.json, holds the type and the image (base64), so a change is a single rename: a reader never sees
// new bytes with an old type. The framer saves a 512 px JPEG (~50-150 KB).
export type PhotoMeta = { type: string; bytes: number; updatedAt: number };
type PhotoFile = PhotoMeta & { data: string };

let cache: { mtimeMs: number; meta: PhotoMeta; data: Buffer } | null = null;

export function readPhoto(): { meta: PhotoMeta; data: Buffer } | null {
  let mtimeMs: number;
  try {
    mtimeMs = statSync(file('photo.json')).mtimeMs;
  } catch {
    cache = null;
    return null;
  }
  if (cache?.mtimeMs === mtimeMs) return cache;
  const p = readJson<PhotoFile>('photo.json');
  if (!p || typeof p.data !== 'string' || !p.type) return null;
  const { data, ...meta } = p;
  cache = { mtimeMs, meta, data: Buffer.from(data, 'base64') };
  return cache;
}

export const readPhotoMeta = (): PhotoMeta | null => readPhoto()?.meta ?? null;

/** The photo as a data: URL for the share cards, or null. next/og draws JPEG and PNG only (the tool saves JPEG). */
export function photoDataUrl(): string | null {
  const p = readPhoto();
  if (!p || !['image/jpeg', 'image/png'].includes(p.meta.type)) return null;
  return `data:${p.meta.type};base64,${p.data.toString('base64')}`;
}

export function savePhoto(data: Buffer, type: string): PhotoMeta {
  const meta = { type, bytes: data.length, updatedAt: Date.now() };
  writeAtomic('photo.json', JSON.stringify({ ...meta, data: data.toString('base64') }));
  return meta;
}

export function removePhoto() {
  rmSync(file('photo.json'), { force: true });
}

/** JPEG, PNG or WebP by magic bytes; null for anything else. */
export function sniffImage(b: Buffer): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// ---------- Admin links and sessions ----------
// Links are made on the server with bin/admin-link.mjs (scripts/admin-link from the workstation) and work ONCE:
// opening one marks it used and starts a session with its own random token, which is what the cookie holds. So a
// link seen later (logs, chat history) is worthless. Only sha256 hashes are stored. Revoking a link ends its sessions.
export type Admin = { id: number; label: string; hash: string; createdAt: number; expiresAt: number; usedAt?: number | null; revokedAt?: number | null };
type Session = { hash: string; adminId: number; createdAt: number; expiresAt: number };

const sha256 = (s: string) => createHash('sha256').update(s).digest();
const TOKEN = /^[A-Za-z0-9_-]{20,100}$/;

/** Constant-time lookup of a hashed token in a list; checks every entry, doesn't stop early. */
function match<T extends { hash: string }>(list: T[], token: string | undefined | null): T | null {
  if (!token || !TOKEN.test(token)) return null;
  const want = sha256(token);
  let found: T | null = null;
  for (const e of list) {
    const have = Buffer.from(e.hash, 'hex');
    if (have.length === want.length && timingSafeEqual(have, want)) found = e;
  }
  return found;
}

const openAdmin = (a: Admin | null | undefined, now: number) => (a && !a.revokedAt && a.expiresAt > now ? a : null);
const SESSION_MS = 30 * 86400000;

/** Opens an admin link: if it is unused, open and unexpired, marks it used and returns a new session. */
export function redeemLink(code: string, now = Date.now()): { token: string; expiresAt: number } | null {
  const admins = readJson<Admin[]>('admins.json') || [];
  const a = openAdmin(match(admins, code), now);
  if (!a || a.usedAt) return null;
  a.usedAt = now;
  writeAtomic('admins.json', JSON.stringify(admins, null, 2));
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Math.min(a.expiresAt, now + SESSION_MS);
  const sessions = (readJson<Session[]>('sessions.json') || []).filter((s) => s.expiresAt > now);
  sessions.push({ hash: sha256(token).toString('hex'), adminId: a.id, createdAt: now, expiresAt });
  writeAtomic('sessions.json', JSON.stringify(sessions));
  return { token, expiresAt };
}

/** The admin behind a session token, or null (unknown, expired, signed out, or its link revoked or expired). */
export function findSession(token: string | undefined | null, now = Date.now()): Admin | null {
  const s = match(readJson<Session[]>('sessions.json') || [], token);
  if (!s || s.expiresAt <= now) return null;
  return openAdmin((readJson<Admin[]>('admins.json') || []).find((a) => a.id === s.adminId), now);
}

/** Signs a session out on the server. */
export function endSession(token: string | undefined | null) {
  const sessions = readJson<Session[]>('sessions.json') || [];
  const s = match(sessions, token);
  if (s) writeAtomic('sessions.json', JSON.stringify(sessions.filter((x) => x !== s)));
}
