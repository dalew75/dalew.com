// The text the SSH app (`ssh dalew.com`, ssh/server.mjs) shows: about, now, projects and links, already turned from
// markdown into plain terminal text with full URLs. The site owns its content; the SSH app only prints this.
// Public (everything here is on the site already).
import { NextResponse } from 'next/server';
import { readDoc } from '@/lib/content';
import { siteProjects } from '@/lib/projects';
import { SITE, SOCIALS } from '@/lib/seo';
import { toText } from '@/lib/terminal-text';

export const dynamic = 'force-dynamic';

export function GET() {
  const about = readDoc('about');
  const now = readDoc('now');
  const projects = siteProjects().map((p) => ({
    title: p.title,
    status: p.status || p.state,
    blurb: p.blurb,
    url: `${SITE.url}/projects/${p.slug}`,
  }));
  return NextResponse.json(
    {
      name: SITE.name,
      tagline: SITE.tagline,
      url: SITE.url,
      about: about ? toText(about.body, SITE.url) : '',
      now: now ? toText(now.body, SITE.url) : '',
      nowUpdated: now?.data.updated || '',
      projects,
      links: [{ label: 'Website', href: SITE.url }, ...SOCIALS],
    },
    { headers: { 'cache-control': 'public, max-age=60' } },
  );
}
