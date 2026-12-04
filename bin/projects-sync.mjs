#!/usr/bin/env node
// Builds the project list the Admin panel picks from, and screenshots the public live sites, then sends both to the
// site's data dir. Run on the workstation (it reads the owner's projects folder) whenever projects change:
//
//   scripts/projects-sync [--local] [--preview] [--live] [--no-shots]
//
// Sources: the project map's curated data (~/scripts/project-map.d/meta.json: share-safe one-line descriptions, icons,
// areas, status; its `excluded` list is skipped), each project's last commit date, and the public live URLs in
// content/projects/*.md (`repo:` + `link:`) and content/live-sites.json. Only those public URLs get screenshots;
// code-gated or private sites never do. Writes catalog.json + thumbs/<key>.jpg; the owner's pick (projects.json) is
// left alone.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const META = process.env.PROJECT_MAP_META || join(homedir(), 'scripts/project-map.d/meta.json');
const PROJECTS = process.env.PROJECTS_DIR || join(homedir(), 'dev/github/dalew75');
const PLAYWRIGHT = process.env.PLAYWRIGHT_PATH || join(homedir(), 'all-projects/cruisin/node_modules/playwright');
const HOST = process.env.DALEW_HOST || 'fairyboo.art';
const TARGETS = { local: join(ROOT, '.data'), preview: '/home/dale/data/dalew-preview', live: '/home/dale/data/dalew' };

const args = process.argv.slice(2);
const shots = !args.includes('--no-shots');
const targets = Object.keys(TARGETS).filter((t) => args.includes(`--${t}`));
if (!targets.length || args.includes('-h') || args.includes('--help')) {
  console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(targets.length ? 0 : 1);
}

// ---- Public live URLs (content/projects links + content/live-sites.json) ----
const urls = {};
for (const f of readdirSync(join(ROOT, 'content/projects')).filter((f) => f.endsWith('.md'))) {
  const t = readFileSync(join(ROOT, 'content/projects', f), 'utf8');
  const repo = t.match(/^repo:\s*(.+)$/m)?.[1]?.trim();
  const link = t.match(/^link:\s*(https:\/\/\S+)\s*$/m)?.[1];
  if (repo && link) urls[repo] = link;
}
const extra = join(ROOT, 'content/live-sites.json');
if (existsSync(extra)) Object.assign(urls, JSON.parse(readFileSync(extra, 'utf8')).sites || {});

// ---- Catalog from the project map ----
const meta = JSON.parse(readFileSync(META, 'utf8'));
const areas = Object.fromEntries((meta.clusters || []).map((c) => [c.id, c.name]));
const excluded = new Set(Object.keys(meta.excluded || {}));
const lastCommit = (key) => {
  const dir = join(PROJECTS, key);
  if (!existsSync(join(dir, '.git'))) return null;
  try {
    return execFileSync('git', ['-C', dir, 'log', '-1', '--format=%cs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
};
const items = Object.entries(meta.projects || {})
  .filter(([key]) => !excluded.has(key) && /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/.test(key))
  .map(([key, v]) => ({
    key,
    name: v.name || key.replace(/[-_.]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()),
    icon: v.icon || null,
    desc: v.desc || '',
    cluster: v.cluster || 'core',
    area: areas[v.cluster] || 'Other',
    status: v.status || 'prototype',
    url: urls[key] || null,
    updated: lastCommit(key),
    // --no-shots keeps the screenshots already on the site (the site checks the file exists before showing one).
    thumb: !shots && !!urls[key],
  }));

// ---- Screenshots of the public live sites ----
const stage = mkdtempSync(join(process.env.CLAUDE_JOB_DIR ? join(process.env.CLAUDE_JOB_DIR, 'tmp') : tmpdir(), 'projects-sync-'));
mkdirSync(join(stage, 'thumbs'), { mode: 0o700 });
if (shots) {
  const { chromium } = createRequire(import.meta.url)(PLAYWRIGHT);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5, colorScheme: 'dark' });
  for (const it of items.filter((i) => i.url)) {
    const page = await ctx.newPage();
    try {
      await page.goto(it.url, { waitUntil: 'networkidle', timeout: 25000 }).catch(() => page.waitForTimeout(2000));
      await page.waitForTimeout(1500);
      await page.screenshot({ path: join(stage, 'thumbs', `${it.key}.jpg`), type: 'jpeg', quality: 72 });
      it.thumb = true;
      console.log(`shot  ${it.key}  ${it.url}`);
    } catch (e) {
      console.log(`skip  ${it.key}  ${it.url}  (${e.message.split('\n')[0]})`);
    } finally {
      await page.close();
    }
  }
  await browser.close();
}
writeFileSync(join(stage, 'catalog.json'), JSON.stringify({ generatedAt: Date.now(), items }, null, 1), { mode: 0o600 });
console.log(`${items.length} projects, ${items.filter((i) => i.url).length} live URLs, ${items.filter((i) => i.thumb).length} screenshots`);

// ---- Send ----
for (const t of targets) {
  const dir = TARGETS[t];
  const tar = spawnSync('tar', ['-cz', '-C', stage, 'catalog.json', ...(shots ? ['thumbs'] : [])], { maxBuffer: 1 << 28 });
  if (tar.status !== 0) throw new Error('tar failed');
  // Unpack beside the data, then swap: thumbs/ is replaced whole, so a site taken off the list loses its screenshot.
  const cmd = `set -e; umask 077; d='${dir}'; mkdir -p "$d"; rm -rf "$d/.sync"; mkdir "$d/.sync"; tar -xz --no-same-owner -C "$d/.sync"; ` +
    `mv "$d/.sync/catalog.json" "$d/catalog.json"; if [ -d "$d/.sync/thumbs" ]; then rm -rf "$d/thumbs.old"; ` +
    `[ -d "$d/thumbs" ] && mv "$d/thumbs" "$d/thumbs.old"; mv "$d/.sync/thumbs" "$d/thumbs"; rm -rf "$d/thumbs.old"; fi; rm -rf "$d/.sync"`;
  const r = t === 'local' ? spawnSync('bash', ['-c', cmd], { input: tar.stdout }) : spawnSync('ssh', [HOST, cmd], { input: tar.stdout });
  console.log(`${t}: ${r.status === 0 ? 'sent' : `FAILED ${r.stderr}`}  (${dir})`);
  if (r.status !== 0) process.exitCode = 1;
}
rmSync(stage, { recursive: true, force: true });
