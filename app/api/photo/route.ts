// Change or remove the profile photo (admin only). The photo-framer dialog crops in the browser and PUTs the square
// image here. Guarded by the admin cookie plus a custom header (a cross-site form can't send it: CSRF guard).
import { NextResponse } from 'next/server';
import { currentAdmin, hasCsrfHeader } from '@/lib/admin';
import { removePhoto, savePhoto, sniffImage } from '@/lib/data';

export const dynamic = 'force-dynamic';
const MAX_PHOTO = 3 * 1024 * 1024; // nginx allows 4 MB for this site (droplet nginx/dalew-website)

const json = (status: number, body: object) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });

function guard(req: Request) {
  if (!currentAdmin()) return json(401, { error: 'Admins only.' });
  if (!hasCsrfHeader(req)) return json(403, { error: 'Missing header.' });
  return null;
}

async function readCapped(req: Request): Promise<Buffer | null> {
  const declared = Number(req.headers.get('content-length') || 0);
  if (declared > MAX_PHOTO) return null;
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PHOTO) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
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
  if (!buf) return json(413, { error: 'That photo is too big (3 MB at most).' });
  const type = sniffImage(buf);
  if (!type) return json(415, { error: 'Only JPEG, PNG or WebP photos.' });
  const meta = savePhoto(buf, type);
  return json(200, { photo: meta });
}

export function DELETE(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  removePhoto();
  return json(200, { photo: null });
}
