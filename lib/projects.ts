// The projects the site shows, picked and ordered by the owner in the Admin panel.
// - catalog.json (data dir): every project in the owner's projects folder, with share-safe one-line descriptions from
//   the project map, written by scripts/projects-sync on the workstation (plus thumbs/<key>.jpg screenshots of public
//   live sites). Only admins see the whole catalog.
// - projects.json (data dir): the owner's pick, in order ({ order: [key, ...] }).
// A picked project with a write-up in content/projects (matched by its `repo:` field or slug) shows that write-up;
// one without gets a page built from the catalog. With no pick saved yet, the site shows the content/projects files.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Kind, type Project, type State, listProjects } from './content';
import { dataDir, writeAtomic } from './data';

export type CatalogItem = {
  key: string;
  name: string;
  icon?: string;
  desc: string;
  cluster: string;
  area: string;
  status: 'public' | 'running' | 'tool' | 'prototype' | 'stale' | string;
  url?: string | null;
  updated?: string | null;
  thumb?: boolean;
};
type Catalog = { generatedAt: number; items: CatalogItem[] };

const KEY = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

function readJson<T>(name: string): T | null {
  try {
    return JSON.parse(readFileSync(join(dataDir(), name), 'utf8')) as T;
  } catch {
    return null;
  }
}

export function readCatalog(): Catalog | null {
  const c = readJson<Catalog>('catalog.json');
  return c && Array.isArray(c.items) ? { generatedAt: c.generatedAt || 0, items: c.items.filter((i) => i && KEY.test(i.key)) } : null;
}

export function readOrder(): string[] | null {
  const s = readJson<{ order: unknown }>('projects.json');
  return s && Array.isArray(s.order) ? s.order.filter((k): k is string => typeof k === 'string' && KEY.test(k)) : null;
}

/** Projects with a write-up in content/projects that the synced catalog lacks (so they can still be picked). */
export function docItems(catalog: Catalog | null): CatalogItem[] {
  const keys = new Set((catalog?.items || []).map((i) => i.key));
  return listProjects()
    .filter((p) => !keys.has(p.repo || p.slug))
    .map((p) => ({ key: p.repo || p.slug, name: p.title, icon: p.icon, desc: p.blurb, cluster: 'sites', area: 'Write-up only', status: p.state === 'live' ? 'public' : 'prototype', url: p.link || null }));
}

/** Saves the owner's pick. Keys must be in the catalog or have a write-up; duplicates dropped; at most 60. */
export function saveOrder(order: string[]): string[] {
  const catalog = readCatalog();
  const known = new Set([...(catalog?.items || []), ...docItems(catalog)].map((i) => i.key));
  const clean = [...new Set(order.filter((k) => typeof k === 'string' && known.has(k)))].slice(0, 60);
  writeAtomic('projects.json', JSON.stringify({ order: clean, updatedAt: Date.now() }, null, 2));
  return clean;
}

export const thumbFile = (key: string) => (KEY.test(key) ? join(dataDir(), 'thumbs', `${key}.jpg`) : null);

/** A thumb is public only while its project is in the catalog with a screenshot. */
export const thumbAllowed = (key: string) => !!readCatalog()?.items.some((i) => i.key === key && i.thumb);
const thumbUrl = (i: CatalogItem, v: number) => (i.thumb && existsSync(thumbFile(i.key) || '') ? `/thumbs/${encodeURIComponent(i.key)}.jpg?v=${v}` : undefined);

const KIND_OF: Record<string, Kind> = { games: 'games', sites: 'apps', life: 'apps', media: 'apps', ai: 'ai', speech: 'ai', core: 'ai', inbox: 'ai', trading: 'ai' };
const STATE_OF: Record<string, State> = { public: 'live', running: 'live', tool: 'live', prototype: 'building', stale: 'building' };
const STATUS_OF: Record<string, string> = { public: 'Live on the web', running: 'Running every day', tool: 'In use', prototype: 'Prototype', stale: 'On hold' };

const slugOf = (key: string) => key.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');

function fromCatalog(i: CatalogItem, order: number, v: number): Project {
  return {
    slug: slugOf(i.key),
    title: i.name,
    icon: i.icon || '✨',
    blurb: i.desc,
    status: STATUS_OF[i.status] || '',
    state: STATE_OF[i.status] || 'building',
    kind: KIND_OF[i.cluster] || 'apps',
    tags: [],
    link: i.url || undefined,
    featured: order < 3,
    order,
    body: '',
    repo: i.key,
    thumb: thumbUrl(i, v),
    updated: i.updated || undefined,
    area: i.area,
    generated: true,
  };
}

/** The projects to show, in order: the owner's pick when saved, else the content/projects files. */
export function siteProjects(): Project[] {
  const docs = listProjects();
  const catalog = readCatalog();
  const v = catalog?.generatedAt || 0;
  const byKey = new Map((catalog?.items || []).map((i) => [i.key, i]));
  const enrich = (p: Project): Project => {
    const i = byKey.get(p.repo || p.slug);
    return i ? { ...p, thumb: thumbUrl(i, v), updated: i.updated || undefined, area: i.area, link: p.link || i.url || undefined } : p;
  };
  const order = readOrder();
  if (!order || !catalog) return docs.map(enrich);
  const out: Project[] = [];
  order.forEach((key, n) => {
    const doc = docs.find((d) => d.repo === key || d.slug === key);
    if (doc) out.push({ ...enrich(doc), order: n, featured: n < 3 });
    else if (byKey.has(key)) out.push(fromCatalog(byKey.get(key)!, n, v));
  });
  return out;
}

/** One project page: anything shown, plus any content/projects write-up (old links keep working). */
export function findProject(slug: string): Project | undefined {
  return siteProjects().find((p) => p.slug === slug) || listProjects().find((p) => p.slug === slug);
}
