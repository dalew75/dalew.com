// Screenshots of public live project sites, made by scripts/projects-sync (thumbs/<key>.jpg in the data dir).
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { thumbAllowed, thumbFile } from '@/lib/projects';

export const dynamic = 'force-dynamic';

export function GET(req: Request, { params }: { params: { file: string } }) {
  let data: Buffer;
  try {
    const key = decodeURIComponent(params.file.match(/^(.+)\.jpg$/)?.[1] || '');
    const path = thumbAllowed(key) ? thumbFile(key) : null;
    if (!path) throw new Error('no thumb');
    data = readFileSync(path);
  } catch {
    return new Response('Not found', { status: 404 });
  }
  const etag = `"${createHash('sha1').update(data).digest('hex').slice(0, 16)}"`;
  const headers = { etag, 'cache-control': 'public, max-age=3600', 'x-content-type-options': 'nosniff' };
  if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(data), { headers: { ...headers, 'content-type': 'image/jpeg' } });
}
