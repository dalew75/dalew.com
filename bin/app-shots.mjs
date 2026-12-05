// Pictures of the owner's private and local apps for the project list, behind an approval step.
//
// <shots folder>/sources.json (kept out of this public repo: local ports are private) names a source per project (a URL on this computer, or an image file in a project's repo).
// `projects-sync review` captures each into the review folder; `projects-sync approve <key>` moves one into approved/
// and records its sha256. A send includes only approved pictures whose file still matches its recorded hash, so a
// capture is never published without the owner having looked at that exact image.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, normalize } from 'node:path';

export const KEY = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;
export const shotsDir = () => process.env.DALEW_SHOTS_DIR || join(homedir(), '.local/share/dalew-shots');
const sha256 = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

/** Checks sources.json; returns [{key, url|file, viewport, waitFor}] or throws naming the bad entry. */
export function parseShots(json) {
  const out = [];
  for (const [key, s] of Object.entries(json?.shots || {})) {
    if (!KEY.test(key)) throw new Error(`app-shots: bad key ${key}`);
    if (!s || typeof s !== 'object') throw new Error(`app-shots: ${key} is not an object`);
    const viewport = s.viewport || 'desktop';
    if (!['desktop', 'phone'].includes(viewport)) throw new Error(`app-shots: ${key} viewport must be desktop or phone`);
    if (s.url) {
      // No secrets in a URL either: the file is plain text and the source is shown on the contact sheet (no tokens, codes or keys in the query).
      const u = new URL(s.url);
      const loop = u.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(u.hostname);
      if (!loop && u.protocol !== 'https:') throw new Error(`app-shots: ${key} url must be http://127.0.0.1 or https`);
      if (/[?&](token|code|key|secret|auth|k|access[_-]?code)=/i.test(u.search)) throw new Error(`app-shots: ${key} url carries a secret-looking parameter`);
      // click: page-only steps before the picture (close a pop-up). Never use it to drive an app's shared state.
      const click = s.click ?? [];
      if (!Array.isArray(click) || click.length > 5 || click.some((c) => typeof c !== 'string' || !c || c.length > 200)) throw new Error(`app-shots: ${key} click must be up to 5 selectors`);
      out.push({ key, url: u.href, viewport, waitFor: s.waitFor || null, click });
    } else if (s.file) {
      const f = normalize(s.file);
      if (f.startsWith('/') || f.startsWith('..') || !/\.(png|jpe?g|webp)$/i.test(f)) throw new Error(`app-shots: ${key} file must be <repo>/<path>.png|jpg|webp`);
      out.push({ key, file: f, viewport });
    } else throw new Error(`app-shots: ${key} needs url or file`);
  }
  return out;
}

const readApproved = (dir) => (existsSync(join(dir, 'approved.json')) ? JSON.parse(readFileSync(join(dir, 'approved.json'), 'utf8')) : {});
const writeApproved = (dir, a) => writeFileSync(join(dir, 'approved.json'), JSON.stringify(a, null, 1) + '\n', { mode: 0o600 });

/** Moves review/<key>.jpg to approved/ and records its hash. Returns the keys approved; throws for one not in review. */
export function approve(dir, keys) {
  mkdirSync(join(dir, 'approved'), { recursive: true, mode: 0o700 });
  const a = readApproved(dir);
  const meta = existsSync(join(dir, 'review/review.json')) ? JSON.parse(readFileSync(join(dir, 'review/review.json'), 'utf8')) : {};
  for (const key of keys) {
    const src = join(dir, 'review', `${key}.jpg`);
    if (!KEY.test(key) || !existsSync(src)) throw new Error(`nothing to approve for ${key} (run review first)`);
    renameSync(src, join(dir, 'approved', `${key}.jpg`));
    a[key] = { sha256: sha256(join(dir, 'approved', `${key}.jpg`)), source: meta[key]?.source || null, approvedAt: new Date().toISOString() };
  }
  writeApproved(dir, a);
  return keys;
}

/** Removes a key's picture from review and approved (it then stops showing on the next send). */
export function drop(dir, keys) {
  const a = readApproved(dir);
  for (const key of keys) {
    if (!KEY.test(key)) continue;
    rmSync(join(dir, 'review', `${key}.jpg`), { force: true });
    rmSync(join(dir, 'approved', `${key}.jpg`), { force: true });
    delete a[key];
  }
  if (existsSync(dir)) writeApproved(dir, a);
}

/** Approved pictures still matching their recorded hash: [{key, path}]; a changed or missing file is left out. */
export function approvedThumbs(dir) {
  const out = [];
  for (const [key, v] of Object.entries(readApproved(dir))) {
    const path = join(dir, 'approved', `${key}.jpg`);
    if (KEY.test(key) && existsSync(path) && sha256(path) === v.sha256) out.push({ key, path });
    else console.log(`skip  ${key}  approved picture missing or changed since approval: run review + approve again`);
  }
  return out;
}

/** Copies the approved pictures for the given catalog keys into <stage>/thumbs; returns the keys copied. */
export function stageApproved(dir, stageThumbs, keys) {
  const want = new Set(keys);
  return approvedThumbs(dir)
    .filter((t) => want.has(t.key))
    .map((t) => (copyFileSync(t.path, join(stageThumbs, `${t.key}.jpg`)), t.key));
}

/** Contact sheet for review/: each picture with its key, source and the command to approve it. */
export function contactSheet(entries) {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const cards = entries
    .map((e) => `<figure><img src="${esc(e.key)}.jpg?${Date.now()}" width="640" height="400"><figcaption><b>${esc(e.key)}</b> · ${esc(e.source)}<br>` +
      `<code>scripts/projects-sync approve ${esc(e.key)}</code></figcaption></figure>`)
    .join('\n');
  return `<!doctype html><meta charset="utf-8"><title>dalew.com app pictures: review</title>
<style>body{background:#111;color:#ddd;font:15px system-ui;margin:24px}figure{display:inline-block;margin:0 24px 32px 0;vertical-align:top}
img{display:block;border:1px solid #333;max-width:100%;height:auto}code{color:#9cf}</style>
<h1>Check each picture for personal data before approving</h1>
<p>Nothing here is on the site. Approve: <code>scripts/projects-sync approve &lt;key…&gt;</code> · Drop: <code>scripts/projects-sync drop &lt;key…&gt;</code></p>
${cards || '<p>No pictures captured.</p>'}`;
}
