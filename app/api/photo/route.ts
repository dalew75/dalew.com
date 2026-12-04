// Change or remove the profile photo (admin only). The photo-framer dialog crops in the browser and PUTs one multipart
// request: `photo` (the 256 px display copy, public at /photo), `original` (the file as picked, admin-only at
// /api/photo/original) and `crop` (JSON). Guarded by the admin cookie plus a custom header (CSRF guard).
import { NextResponse } from 'next/server';
import { currentAdmin, hasCsrfHeader } from '@/lib/admin';
import { hasMetadata, originalMeta, readPhotoMeta, removePhoto, savePhoto, sniffImage, type Crop } from '@/lib/data';

export const dynamic = 'force-dynamic';
const MAX_BODY = 25 * 1024 * 1024; // nginx allows 25 MB for this site (droplet nginx/dalew-website)
const MAX_PHOTO = 1024 * 1024;
const MAX_ORIGINAL = 20 * 1024 * 1024;

const json = (status: number, body: object) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });

function guard(req: Request, csrf = true) {
  if (!currentAdmin()) return json(401, { error: 'Admins only.' });
  if (csrf && !hasCsrfHeader(req)) return json(403, { error: 'Missing header.' });
  return null;
}

async function readCapped(req: Request): Promise<Buffer | null> {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > MAX_BODY) return null;
  if (!req.body) return Buffer.alloc(0);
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
  return Buffer.concat(parts);
}

function parseCrop(v: FormDataEntryValue | null): Crop | null {
  if (typeof v !== 'string' || v.length > 200) return null;
  try {
    const c = JSON.parse(v);
    return [c.sx, c.sy, c.side].every((n) => Number.isFinite(n)) ? { sx: Math.round(c.sx), sy: Math.round(c.sy), side: Math.round(c.side) } : null;
  } catch {
    return null;
  }
}

/** Admins: what is stored (for the Admin panel). */
export function GET(req: Request) {
  const denied = guard(req, false);
  if (denied) return denied;
  const meta = readPhotoMeta();
  const o = originalMeta();
  return json(200, { photo: meta ? { type: meta.type, bytes: meta.bytes, updatedAt: meta.updatedAt } : null, original: o ? { type: o.type, bytes: o.bytes } : null });
}

export async function PUT(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  let buf: Buffer | null;
  try {
    buf = await readCapped(req);
  } catch {
    return json(400, { error: 'Upload failed.' });
  }
  if (!buf) return json(413, { error: 'That upload is too big (20 MB at most for the original).' });

  let photo: Buffer = buf;
  let original: { data: Buffer; type: string; crop: Crop | null } | null = null;
  if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
    let form: FormData;
    try {
      form = await new Response(new Uint8Array(buf), { headers: { 'content-type': req.headers.get('content-type')! } }).formData();
    } catch {
      return json(400, { error: 'Upload failed.' });
    }
    const p = form.get('photo');
    if (!(p instanceof Blob)) return json(400, { error: 'No photo in the upload.' });
    photo = Buffer.from(await p.arrayBuffer());
    const o = form.get('original');
    if (o instanceof Blob) {
      if (o.size > MAX_ORIGINAL) return json(413, { error: 'The original is too big (20 MB at most).' });
      const data = Buffer.from(await o.arrayBuffer());
      const type = sniffImage(data, true);
      if (!type) return json(415, { error: 'The original must be a JPEG, PNG, WebP, HEIC or AVIF photo.' });
      original = { data, type, crop: parseCrop(form.get('crop')) };
    }
  }
  if (photo.length > MAX_PHOTO) return json(413, { error: 'The framed photo is too big (1 MB at most).' });
  const type = sniffImage(photo);
  if (type !== 'image/jpeg' && type !== 'image/png') return json(415, { error: 'The framed photo must be a JPEG or PNG.' });
  // The public copy must never carry camera data (GPS): the framer re-draws it on a canvas, and this enforces it.
  if (hasMetadata(photo)) return json(415, { error: 'The framed photo still has camera data. Use the photo tool.' });
  const meta = savePhoto(photo, type, original);
  return json(200, { photo: { type: meta.type, bytes: meta.bytes, updatedAt: meta.updatedAt }, original: meta.original ? { type: meta.original.type, bytes: meta.original.bytes } : null });
}

export function DELETE(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  removePhoto();
  return json(200, { photo: null, original: null });
}
