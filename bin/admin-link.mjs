#!/usr/bin/env node
// Make, list or revoke dalew.com admin links. Runs where the data lives (the server: scripts/admin-link runs it over
// ssh from the workstation; locally it uses ./.data). Self-contained, no imports from the app, so it can be piped to
// `node --input-type=module -` on the server without a checkout. Codes are shown once and work once (the app swaps
// them for a session); only a sha256 is kept. Revoking a link also ends the sign-in it started.
//   node bin/admin-link.mjs new "Dale" [--expires 30d] [--url https://dalew.com]
//   node bin/admin-link.mjs list
//   node bin/admin-link.mjs revoke <id|label>
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const dir = resolve(process.env.DALEW_DATA_DIR || join(process.cwd(), '.data'));
const path = join(dir, 'admins.json');
const load = () => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []);
function save(list) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(`${path}.tmp`, JSON.stringify(list, null, 2), { mode: 0o600 });
  renameSync(`${path}.tmp`, path);
}
const days = (s) => {
  const m = /^(\d+)d$/.exec(s || '30d');
  if (!m || +m[1] < 1 || +m[1] > 30) throw new Error('--expires must be 1d to 30d');
  return +m[1];
};
const when = (t) => new Date(t).toISOString().slice(0, 16).replace('T', ' ');

const args = process.argv.slice(2).filter((a) => a !== '-');
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const expires = flag('--expires');
const url = (flag('--url') || process.env.DALEW_URL || 'https://dalew.com').replace(/\/$/, '');
const [cmd, arg] = args;

try {
  if (cmd === 'new' && arg) {
    const list = load();
    const code = randomBytes(24).toString('base64url');
    const now = Date.now();
    const id = list.reduce((m, a) => Math.max(m, a.id), 0) + 1;
    list.push({ id, label: arg.slice(0, 60), hash: createHash('sha256').update(code).digest('hex'), createdAt: now, expiresAt: now + days(expires) * 86400000, usedAt: null, revokedAt: null });
    save(list);
    console.log(`Admin link #${id} for ${arg}: works once, within ${days(expires)} days; that sign-in lasts until then. Open it yourself; don't paste it in a chat (link previews would use it up).`);
    console.log(`${url}/admin/${code}`);
  } else if (cmd === 'list') {
    const list = load();
    if (!list.length) console.log('No admin links.');
    for (const a of list) {
      const state = a.revokedAt ? 'revoked' : a.expiresAt <= Date.now() ? 'expired' : a.usedAt ? `signed in ${when(a.usedAt)}` : 'unused';
      console.log(`#${a.id}  ${a.label}  ${state}  made ${when(a.createdAt)}  ends ${when(a.expiresAt)}`);
    }
  } else if (cmd === 'revoke' && arg) {
    const list = load();
    const hits = list.filter((a) => !a.revokedAt && (String(a.id) === arg.replace(/^#/, '') || a.label === arg));
    if (!hits.length) throw new Error(`No open admin link matches ${arg}`);
    for (const a of hits) a.revokedAt = Date.now();
    save(list);
    console.log(`Revoked ${hits.map((a) => `#${a.id} ${a.label}`).join(', ')}`);
  } else {
    console.log('Usage: admin-link new "<label>" [--expires 30d] | list | revoke <id|label>');
    process.exit(cmd ? 1 : 0);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
