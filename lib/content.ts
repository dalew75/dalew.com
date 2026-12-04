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

export function readDoc(name: string): Doc | null {
  const file = path.join(process.cwd(), 'content', `${name}.md`);
  return existsSync(file) ? parse(name, readFileSync(file, 'utf8')) : null;
}

export const KINDS = { apps: 'Apps', ai: 'AI helpers', client: 'Client work', games: 'Games' } as const;
export type Kind = keyof typeof KINDS;
export type State = 'live' | 'beta' | 'building';

export type Project = {
  slug: string;
  title: string;
  icon: string;
  blurb: string;
  status: string;
  state: State;
  kind: Kind;
  tags: string[];
  link?: string;
  linkLabel?: string;
  featured: boolean;
  order: number;
  body: string;
  /** The project's folder name in the owner's projects (project-map key); links a page to the synced catalog. */
  repo?: string;
  /** Filled in from the synced catalog (lib/projects.ts). */
  thumb?: string;
  updated?: string;
  area?: string;
  /** No write-up in content/projects: the page is built from the catalog's one-line description. */
  generated?: boolean;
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
      state: (['live', 'beta', 'building'].includes(d.data.state) ? d.data.state : 'building') as State,
      kind: (d.data.kind in KINDS ? d.data.kind : 'apps') as Kind,
      featured: d.data.featured === 'true',
      tags: (d.data.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
      link: d.data.link || undefined,
      linkLabel: d.data.linkLabel || undefined,
      order: Number(d.data.order || 99),
      body: d.body,
      repo: d.data.repo || undefined,
    }))
    .sort((a, b) => a.order - b.order);
}
