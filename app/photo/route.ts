// The profile photo, from the data dir. 404 until the owner sets one.
import { readPhoto } from '@/lib/data';

export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  const p = readPhoto();
  if (!p) return new Response('No photo yet', { status: 404, headers: { 'cache-control': 'no-store' } });
  const etag = `"${p.meta.updatedAt.toString(36)}-${p.meta.bytes.toString(36)}"`;
  const headers = { etag, 'cache-control': 'public, no-cache', 'x-content-type-options': 'nosniff' };
  if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(p.data), { headers: { ...headers, 'content-type': p.meta.type } });
}
