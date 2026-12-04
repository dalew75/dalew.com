// Live data that changes without a deploy: the profile photo and the admin links. It lives in DALEW_DATA_DIR
// (/home/dale/data/dalew on the server, shared by both deploy slots; a separate dir for the preview), never in the
// repo. Locally it defaults to ./.data (gitignored). Server-only.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
// One file, photo.json, holds the type and the public image (base64), so a change is a single rename: a reader never
// sees new bytes with an old type. The public image is the framer's display-size copy (256 px JPEG, ~20-40 KB). The
// original upload (full size, EXIF and all) is kept beside it in originals/ and served only to admins
// (/api/photo/original); photo.json names it, so the rename of photo.json is also what switches originals.
export type Crop = { sx: number; sy: number; side: number };
export type OriginalMeta = { file: string; type: string; bytes: number; crop?: Crop | null };
export type PhotoMeta = { type: string; bytes: number; updatedAt: number; original?: OriginalMeta | null };
type PhotoFile = PhotoMeta & { data: string };
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/avif': 'avif' };
const ORIGINAL_FILE = /^\d+-[a-f0-9]{8}\.(jpg|png|webp|heic|avif)$/;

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

const originalPath = (name: string) => join(dataDir(), 'originals', name);

/** Saves the public photo and, optionally, the original upload. The original file is written first; the rename of
 *  photo.json switches both at once; then the previous original is deleted (only the current one is kept). */
export function savePhoto(data: Buffer, type: string, original?: { data: Buffer; type: string; crop?: Crop | null } | null): PhotoMeta {
  const previous = readJson<PhotoFile>('photo.json')?.original?.file;
  const updatedAt = Date.now();
  let orig: OriginalMeta | null = null;
  if (original) {
    const name = `${updatedAt}-${randomBytes(4).toString('hex')}.${EXT[original.type]}`;
    const dir = join(dataDir(), 'originals');
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
    writeAtomic(join('originals', name), original.data);
    orig = { file: name, type: original.type, bytes: original.data.length, crop: original.crop ?? null };
  }
  const meta: PhotoMeta = { type, bytes: data.length, updatedAt, original: orig };
  writeAtomic('photo.json', JSON.stringify({ ...meta, data: data.toString('base64') }));
  if (previous && previous !== orig?.file && ORIGINAL_FILE.test(previous)) rmSync(originalPath(previous), { force: true });
  pruneOriginals(orig?.file ?? null, updatedAt);
  return meta;
}

/** Deletes originals no photo.json names (left by two overlapping uploads), once they are a minute old. */
function pruneOriginals(keep: string | null, now: number) {
  let names: string[] = [];
  try {
    names = readdirSync(join(dataDir(), 'originals'));
  } catch {
    return;
  }
  const current = readJson<PhotoFile>('photo.json')?.original?.file;
  for (const n of names) {
    if (n === keep || n === current || !ORIGINAL_FILE.test(n)) continue;
    if (now - Number(n.split('-')[0]) > 60000) rmSync(originalPath(n), { force: true });
  }
}

/** True when an image carries camera metadata (JPEG APP1 Exif/XMP, PNG eXIf/tEXt/iTXt/zTXt). The public copy must not. */
export function hasMetadata(b: Buffer): boolean {
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 4 <= b.length && b[i] === 0xff) {
      const marker = b[i + 1];
      if (marker === 0xda || marker === 0xd9) break; // start of scan / end: no more metadata segments
      const len = b.readUInt16BE(i + 2);
      if (marker === 0xe1) return true; // APP1 = Exif or XMP
      i += 2 + len;
    }
    return false;
  }
  if (b.length > 8 && b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') {
    let i = 8;
    while (i + 8 <= b.length) {
      const len = b.readUInt32BE(i);
      const type = b.toString('ascii', i + 4, i + 8);
      if (['eXIf', 'tEXt', 'iTXt', 'zTXt'].includes(type)) return true;
      if (type === 'IEND') break;
      i += 12 + len;
    }
  }
  return false;
}

export function removePhoto() {
  const previous = readJson<PhotoFile>('photo.json')?.original?.file;
  rmSync(file('photo.json'), { force: true });
  if (previous && ORIGINAL_FILE.test(previous)) rmSync(originalPath(previous), { force: true });
}

/** The stored original's details, only when its file is really there (the preview copies photo.json alone). */
export function originalMeta(): OriginalMeta | null {
  const o = readPhotoMeta()?.original;
  return o && ORIGINAL_FILE.test(o.file) && existsSync(originalPath(o.file)) ? o : null;
}

/** The original upload, for admins only; null when there is none (older photo, the preview, or a bad name). */
export function readOriginal(): { meta: OriginalMeta; data: Buffer } | null {
  const o = readPhotoMeta()?.original;
  if (!o || !ORIGINAL_FILE.test(o.file) || !EXT[o.type]) return null;
  try {
    return { meta: o, data: readFileSync(originalPath(o.file)) };
  } catch {
    return null;
  }
}

/** JPEG, PNG or WebP by magic bytes (plus HEIC and AVIF when `originals` is set: phone photos); else null. */
export function sniffImage(b: Buffer, originals = false): string | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (originals && b.length > 12 && b.toString('ascii', 4, 8) === 'ftyp') {
    const brand = b.toString('ascii', 8, 12);
    if (/^(heic|heix|heim|heis|mif1|msf1)$/.test(brand)) return 'image/heic';
    if (/^(avif|avis)$/.test(brand)) return 'image/avif';
  }
  return null;
}

// ---------- Work requests (the Work With Me form) ----------
// Every request is appended to leads.jsonl (600) before the owner is notified, so none is lost if the bridge is down.
export type Lead = { id: string; at: number; kind: string; need: string; name: string; reach: string; timeline: string; via: string; notified?: boolean };

export function saveLead(lead: Omit<Lead, 'id' | 'at'>, now = Date.now()): Lead {
  const full: Lead = { id: randomBytes(6).toString('hex'), at: now, ...lead };
  const dir = dataDir();
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
  appendFileSync(file('leads.jsonl'), JSON.stringify(full) + '\n', { mode: 0o600 });
  return full;
}

/** Size of leads.jsonl in bytes (0 when missing). */
export function leadsBytes(): number {
  try {
    return statSync(file('leads.jsonl')).size;
  } catch {
    return 0;
  }
}

/** Records that the owner was notified about a saved request (a marker line; readLeads merges it). */
export function markNotified(id: string) {
  appendFileSync(file('leads.jsonl'), JSON.stringify({ id, notified: true, marker: true }) + '\n', { mode: 0o600 });
}

/** Saved requests, newest first. */
export function readLeads(limit = 100): Lead[] {
  let text = '';
  try {
    text = readFileSync(file('leads.jsonl'), 'utf8');
  } catch {
    return [];
  }
  const out: Lead[] = [];
  const byId = new Map<string, Lead>();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      const v = JSON.parse(line);
      if (v.marker) {
        const l = byId.get(v.id);
        if (l) l.notified = true;
      } else {
        out.push(v as Lead);
        byId.set(v.id, v as Lead);
      }
    } catch {
      /* a torn line: skip it */
    }
  }
  return out.reverse().slice(0, limit);
}

/** The bridge token for notifications (bridge-token file in the data dir), or null: then requests are saved only. */
export function bridgeToken(): string | null {
  try {
    const t = readFileSync(file('bridge-token'), 'utf8').trim();
    return t || null;
  } catch {
    return null;
  }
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
