// The owner's project pick (Admin panel → Projects). GET: the whole catalog plus the current order (admins only).
// PUT { order: [key, ...] }: save the pick (admin + CSRF header).
import { NextResponse } from 'next/server';
import { currentAdmin, hasCsrfHeader } from '@/lib/admin';
import { docItems, readCatalog, readOrder, saveOrder, siteProjects } from '@/lib/projects';

export const dynamic = 'force-dynamic';

const json = (status: number, body: object) => NextResponse.json(body, { status, headers: { 'cache-control': 'no-store' } });

export function GET() {
  if (!currentAdmin()) return json(401, { error: 'Admins only.' });
  const catalog = readCatalog();
  // No pick saved yet: start from what the site shows now (content/projects with a matching catalog key).
  const items = catalog ? [...catalog.items, ...docItems(catalog)] : [];
  const keys = new Set(items.map((i) => i.key));
  const order = readOrder() ?? siteProjects().map((p) => p.repo || p.slug).filter((k) => keys.has(k));
  return json(200, { generatedAt: catalog?.generatedAt || null, items, order });
}

export async function PUT(req: Request) {
  if (!currentAdmin()) return json(401, { error: 'Admins only.' });
  if (!hasCsrfHeader(req)) return json(403, { error: 'Missing header.' });
  if (Number(req.headers.get('content-length') || 0) > 32768) return json(413, { error: 'Too long.' });
  let body: { order?: unknown };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'Bad request.' });
  }
  if (!readCatalog()) return json(409, { error: 'No project list yet. Run scripts/projects-sync first.' });
  if (!Array.isArray(body.order)) return json(400, { error: 'Bad request.' });
  return json(200, { order: saveOrder(body.order as string[]) });
}
