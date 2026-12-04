// Original photos, work requests and the contact form (lib/data.ts, lib/contact.ts). Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'dalew-data-'));
process.env.DALEW_DATA_DIR = dir;
const data = await import('../lib/data.ts');
const c = await import('../lib/contact.ts');

const jpeg = (n = 64) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n)]);
const heic = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypheic'), Buffer.alloc(32)]);

test('originals: kept beside the photo, replaced and removed with it', () => {
  assert.equal(data.sniffImage(heic), null, 'HEIC only for originals');
  assert.equal(data.sniffImage(heic, true), 'image/heic');
  const m1 = data.savePhoto(jpeg(), 'image/jpeg', { data: jpeg(5000), type: 'image/jpeg', crop: { sx: 1, sy: 2, side: 300 } });
  assert.match(m1.original.file, /^\d+-[a-f0-9]{8}\.jpg$/);
  const o1 = data.readOriginal();
  assert.equal(o1.data.length, 5004);
  assert.deepEqual(o1.meta.crop, { sx: 1, sy: 2, side: 300 });
  const first = join(dir, 'originals', m1.original.file);
  assert.equal(statSync(first).mode & 0o777, 0o600);
  assert.equal(statSync(join(dir, 'originals')).mode & 0o777, 0o700);
  const m2 = data.savePhoto(jpeg(), 'image/jpeg', { data: heic, type: 'image/heic' });
  assert.match(m2.original.file, /\.heic$/);
  assert.throws(() => statSync(first), 'previous original deleted');
  data.removePhoto();
  assert.equal(data.readOriginal(), null);
  assert.throws(() => statSync(join(dir, 'originals', m2.original.file)), 'removed with the photo');
});

test('originals: a tampered file name is refused', () => {
  data.savePhoto(jpeg(), 'image/jpeg', { data: jpeg(10), type: 'image/jpeg' });
  const p = JSON.parse(readFileSync(join(dir, 'photo.json'), 'utf8'));
  p.original.file = '../admins.json';
  writeFileSync(join(dir, 'photo.json'), JSON.stringify(p));
  assert.equal(data.readOriginal(), null);
  data.removePhoto();
});

test('leads: saved 600, newest first, notified marker merged', () => {
  const a = data.saveLead({ kind: 'An app or site', need: 'first one here', name: 'A', reach: 'a@x.co', timeline: 'ASAP', via: 'guided', notified: false });
  data.saveLead({ kind: 'Not sure yet', need: 'second one here', name: 'B', reach: 'b@x.co', timeline: 'Exploring', via: 'terminal', notified: false });
  data.markNotified(a.id);
  const list = data.readLeads();
  assert.deepEqual(list.map((l) => l.name), ['B', 'A']);
  assert.equal(list[1].notified, true);
  assert.equal(list[0].notified, false);
  assert.equal(statSync(join(dir, 'leads.jsonl')).mode & 0o777, 0o600);
});

test('contact form: checks and spam guards', () => {
  const now = Date.now();
  const ok = { kind: 'An AI assistant', need: 'Help me sort my email\u0007 please', name: ' Sam‮ ', reach: 'sam@example.com', timeline: 'ASAP', via: 'terminal', started: now - 10000 };
  const r = c.checkRequest(ok, now);
  assert.equal(r.ok.name, 'Sam');
  assert.equal(r.ok.need, 'Help me sort my email please');
  assert.equal(r.ok.via, 'terminal');
  assert.deepEqual(c.checkRequest({ ...ok, website: 'spam' }, now), { spam: true });
  assert.deepEqual(c.checkRequest({ ...ok, started: now - 500 }, now), { spam: true });
  assert.deepEqual(c.checkRequest({ ...ok, need: 'http://a http://b http://c spam' }, now), { spam: true });
  assert.ok('error' in c.checkRequest({ ...ok, reach: '' }, now));
  assert.ok('error' in c.checkRequest({ ...ok, need: 'short' }, now));
  assert.equal(c.checkRequest({ ...ok, kind: 'evil', timeline: 'x' }, now).ok.kind, 'Not sure yet');
});

test('contact form: rate limit and notification payload', async () => {
  const now = Date.now();
  for (let i = 0; i < 5; i++) assert.equal(c.rateLimited('1.2.3.4', now), false);
  assert.equal(c.rateLimited('1.2.3.4', now), true);
  assert.equal(c.rateLimited('1.2.3.4', now + 3600001), false, 'window passes');
  const req = { kind: 'An AI assistant', need: 'Help me sort my email', name: 'Sam', reach: 'sam@example.com', timeline: 'ASAP', via: 'guided' };
  const n = c.notification(req, 'abc', true);
  assert.equal(n.ai, false);
  assert.equal(n.platform, 'dalew.com');
  assert.equal(n.title, '[preview] Work request: An AI assistant');
  let sent;
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => ((sent = { url, init }), new Response('{}', { status: 200 }));
  try {
    assert.equal(await c.notifyOwner(n, 'tok', 'http://bridge/message.received'), true);
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(sent.init.headers.authorization, 'Bearer tok');
  assert.equal(JSON.parse(sent.init.body).ai, false);
});
