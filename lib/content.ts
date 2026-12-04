import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Markdown files with a small "key: value" frontmatter block. Everything under content/ is public (this repo is public).
export type Doc = { slug: string; data: Record<string, string>; body: string };

function parse(slug: string, text: string): Doc {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { slug, data: {}, body: text.trim() };
  const data: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (kv) data[kv[1]] = kv[2].replace(/^["']|["']$/g, '').trim();
  }
  return { slug, data, body: match[2].trim() };
}

export function readCollection(dir: string): Doc[] {
  const folder = path.join(process.cwd(), 'content', dir);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parse(f.replace(/\.md$/, ''), readFileSync(path.join(folder, f), 'utf8')));
}

export type Project = {
  slug: string;
  title: string;
  icon: string;
  blurb: string;
  status: string;
  tags: string[];
  link?: string;
  linkLabel?: string;
  order: number;
  body: string;
};

export function listProjects(): Project[] {
  return readCollection('projects')
    .filter((d) => d.data.title && d.data.draft !== 'true')
    .map((d) => ({
      slug: d.slug,
      title: d.data.title,
      icon: d.data.icon || '✨',
      blurb: d.data.blurb || '',
      status: d.data.status || '',
      tags: (d.data.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      link: d.data.link || undefined,
      linkLabel: d.data.linkLabel || undefined,
      order: Number(d.data.order || 99),
      body: d.body,
    }))
    .sort((a, b) => a.order - b.order);
}
