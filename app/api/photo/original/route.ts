// The original profile photo upload (full size, EXIF and all), for admins only. Visitors only ever get the 256 px
// display copy at /photo; nothing public links here and it answers 401 without an admin session.
import { NextResponse } from 'next/server';
import { currentAdmin } from '@/lib/admin';
import { readOriginal } from '@/lib/data';

export const dynamic = 'force-dynamic';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/avif': 'avif' };

export function GET() {
  const noStore = { 'cache-control': 'private, no-store' };
  if (!currentAdmin()) return NextResponse.json({ error: 'Admins only.' }, { status: 401, headers: noStore });
  const o = readOriginal();
  if (!o) return NextResponse.json({ error: 'No original saved.' }, { status: 404, headers: noStore });
  return new NextResponse(new Uint8Array(o.data), {
    headers: {
      ...noStore,
      'content-type': o.meta.type,
      'content-length': String(o.data.length),
      'content-disposition': `inline; filename="profile-original.${EXT[o.meta.type]}"`,
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex',
    },
  });
}
