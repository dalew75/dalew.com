#!/usr/bin/env node
// Builds the project list the Admin panel picks from, and screenshots the public live sites, then sends both to the
// site's data dir. Run on the workstation (it reads the owner's projects folder) whenever projects change:
//
//   scripts/projects-sync [--local] [--preview] [--live] [--no-shots]
//   scripts/projects-sync review | approve <key…> | drop <key…>     (pictures of private apps, see bin/app-shots.mjs)
//
// Sources: the project map's curated data (~/scripts/project-map.d/meta.json: share-safe one-line descriptions, icons,
// areas, status; its `excluded` list is skipped), each project's last commit date, and the public live URLs in
// content/projects/*.md (`repo:` + `link:`) and content/live-sites.json, which are screenshot and sent straight away.
// Private apps (sources.json in the shots folder) are only ever sent as pictures the owner approved (review → approve). Writes catalog.json + thumbs/<key>.jpg; the owner's pick (projects.json) is
// left alone.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { approve, approvedThumbs, contactSheet, drop, parseShots, shotsDir, stageApproved } from './app-shots.mjs';
const approvedThumbsKeys = () => approvedThumbs(shotsDir()).map((t) => t.key);

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const META = process.env.PROJECT_MAP_META || join(homedir(), 'scripts/project-map.d/meta.json');
const PROJECTS = process.env.PROJECTS_DIR || join(homedir(), 'dev/github/dalew75');
const PLAYWRIGHT = process.env.PLAYWRIGHT_PATH || join(homedir(), 'all-projects/cruisin/node_modules/playwright');
const HOST = process.env.DALEW_HOST || 'fairyboo.art';
const TARGETS = { local: join(ROOT, '.data'), preview: '/home/dale/data/dalew-preview', live: '/home/dale/data/dalew' };

const args = process.argv.slice(2);
const SHOTS = shotsDir();
const loadPlaywright = () => createRequire(import.meta.url)(PLAYWRIGHT).chromium;

// ---- Private app pictures: review / approve / drop (nothing here is sent) ----
if (args[0] === 'approve' || args[0] === 'drop') {
  const keys = args.slice(1);
  if (!keys.length) throw new Error(`usage: projects-sync ${args[0]} <key…>`);
  if (args[0] === 'approve') approve(SHOTS, keys);
  else drop(SHOTS, keys);
  console.log(`${args[0] === 'approve' ? 'approved' : 'dropped'}: ${keys.join(' ')}  (sent with the next projects-sync --preview/--live)`);
  process.exit(0);
}
if (args[0] === 'review') {
  if (!existsSync(join(SHOTS, 'sources.json'))) throw new Error(`no source list: write ${join(SHOTS, 'sources.json')} (see CLAUDE.md "Pictures of private apps")`);
  const sources = parseShots(JSON.parse(readFileSync(join(SHOTS, 'sources.json'), 'utf8')));
  const only = args.slice(1);
  const review = join(SHOTS, 'review');
  mkdirSync(review, { recursive: true, mode: 0o700 });
  const metaPath = join(review, 'review.json');
  const seen = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
  const browser = await loadPlaywright().launch();
  for (const s of sources.filter((s) => !only.length || only.includes(s.key))) {
    const source = s.url || s.file;
    try {
      writeFileSync(join(review, `${s.key}.jpg`), await capture(browser, s), { mode: 0o600 });
      seen[s.key] = { source, capturedAt: new Date().toISOString() };
      console.log(`shot  ${s.key}  ${source}`);
    } catch (e) {
      console.log(`skip  ${s.key}  ${source}  (${e.message.split('\n')[0]})`);
    }
  }
  await browser.close();
  writeFileSync(metaPath, JSON.stringify(seen, null, 1), { mode: 0o600 });
  const entries = Object.entries(seen).filter(([k]) => existsSync(join(review, `${k}.jpg`))).map(([key, v]) => ({ key, source: v.source }));
  writeFileSync(join(review, 'index.html'), contactSheet(entries), { mode: 0o600 });
  console.log(`review: file://${join(review, 'index.html')}  (${entries.length} waiting)`);
  process.exit(0);
}

/** One 640x400 jpg of a source: a desktop page as is; a phone page or an image file centred on a dark frame. */
async function capture(browser, s) {
  const desktop = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.5, colorScheme: 'dark' };
  let img;
  if (s.url) {
    const ctx = await browser.newContext(s.viewport === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', isMobile: true } : desktop);
    try {
      const page = await ctx.newPage();
      // A page that doesn't load (app not running) is a skip, never a picture of the browser's error page.
      const res = await page.goto(s.url, { waitUntil: 'load', timeout: 25000 });
      if (!res || res.status() >= 400) throw new Error(`HTTP ${res ? res.status() : 'no response'}`);
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
      if (s.waitFor) await page.waitForSelector(s.waitFor, { timeout: 10000 });
      await page.waitForTimeout(1500);
      for (const sel of s.click) await page.locator(sel).first().click({ timeout: 3000 }).catch(() => console.log(`      ${s.key}: nothing to click for ${sel}`));
      if (s.click.length) await page.waitForTimeout(500);
      if (s.viewport !== 'phone') return await page.screenshot({ type: 'jpeg', quality: 72 });
      img = { data: await page.screenshot({ type: 'png' }), mime: 'image/png' };
    } finally {
      await ctx.close();
    }
  } else {
    const path = join(PROJECTS, s.file);
    if (!existsSync(path)) throw new Error('file not found');
    const ext = s.file.split('.').pop().toLowerCase();
    img = { data: readFileSync(path), mime: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` };
  }
  const ctx = await browser.newContext(desktop);
  try {
    const page = await ctx.newPage();
    await page.setContent(`<body style="margin:0;background:#0f1215;display:flex;align-items:center;justify-content:center;height:800px">` +
      `<img style="max-width:1200px;max-height:760px;border-radius:12px" src="data:${img.mime};base64,${img.data.toString('base64')}"></body>`);
    await page.waitForFunction(() => document.images[0]?.complete);
    return await page.screenshot({ type: 'jpeg', quality: 72 });
  } finally {
    await ctx.close();
  }
}

const shots = !args.includes('--no-shots');
const targets = Object.keys(TARGETS).filter((t) => args.includes(`--${t}`));
if (!targets.length || args.includes('-h') || args.includes('--help')) {
  console.log(readFileSync(new URL(import.meta.url)).toString().split("\n").slice(1, 12).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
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
  const browser = await loadPlaywright().launch();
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
// ---- Approved pictures of private apps (only ones the owner approved, unchanged since) ----
if (shots) {
  const got = stageApproved(SHOTS, join(stage, 'thumbs'), items.filter((i) => !i.thumb).map((i) => i.key));
  for (const i of items) if (got.includes(i.key)) i.thumb = true;
  if (got.length) console.log(`approved  ${got.join(' ')}`);
} else {
  const ok = new Set(approvedThumbsKeys());
  for (const i of items) if (ok.has(i.key)) i.thumb = true;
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
