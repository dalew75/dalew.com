// Admin links, sessions and photo storage (lib/data.ts). Run: npm test (Node 22.18+/24 strips the TypeScript types).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'dalew-data-'));
process.env.DALEW_DATA_DIR = dir;
const data = await import('../lib/data.ts');

const newLink = (label, ...extra) => {
  const out = execFileSync(process.execPath, ['bin/admin-link.mjs', 'new', label, '--url', 'http://x', ...extra], { env: { ...process.env, DALEW_DATA_DIR: dir } }).toString();
  return /\/admin\/([A-Za-z0-9_-]+)/.exec(out)[1];
};
const cli = (...args) => execFileSync(process.execPath, ['bin/admin-link.mjs', ...args], { env: { ...process.env, DALEW_DATA_DIR: dir } }).toString();

test('a link works once and starts a session', () => {
  const code = newLink('Dale');
  const s = data.redeemLink(code);
  assert.ok(s?.token);
  assert.notEqual(s.token, code);
  assert.equal(data.findSession(s.token)?.label, 'Dale');
  assert.equal(data.redeemLink(code), null, 'second use refused');
  assert.equal(data.findSession(code), null, 'the link code is not a session');
  assert.match(cli('list'), /signed in/);
  assert.equal(statSync(join(dir, 'admins.json')).mode & 0o777, 0o600);
  assert.equal(statSync(join(dir, 'sessions.json')).mode & 0o777, 0o600);
});

test('revoking a link ends its session; sign out ends a session', () => {
  const a = data.redeemLink(newLink('Phone'));
  const b = data.redeemLink(newLink('Laptop'));
  cli('revoke', 'Phone');
  assert.equal(data.findSession(a.token), null);
  assert.ok(data.findSession(b.token));
  data.endSession(b.token);
  assert.equal(data.findSession(b.token), null);
});

test('expired, unknown and malformed tokens are refused', () => {
  const code = newLink('Old', '--expires', '1d');
  assert.equal(data.redeemLink(code, Date.now() + 2 * 86400000), null, 'expired link');
  const s = data.redeemLink(newLink('Soon', '--expires', '1d'));
  assert.equal(data.findSession(s.token, Date.now() + 2 * 86400000), null, 'expired session');
  for (const bad of [undefined, null, '', 'short', '../../etc/passwd/aaaaaaaaaaaaaaaaaaaa', 'x'.repeat(101)]) {
    assert.equal(data.findSession(bad), null);
    assert.equal(data.redeemLink(bad ?? ''), null);
  }
});

test('the CLI refuses expiry over 30 days', () => {
  assert.throws(() => cli('new', 'Long', '--expires', '90d'));
});

test('image sniffing', () => {
  assert.equal(data.sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])), 'image/jpeg');
  assert.equal(data.sniffImage(Buffer.from('\x89PNG\r\n\x1a\n\0', 'latin1')), 'image/png');
  assert.equal(data.sniffImage(Buffer.from('RIFF\0\0\0\0WEBPVP8 ')), 'image/webp');
  assert.equal(data.sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
  assert.equal(data.sniffImage(Buffer.from('<html>')), null);
});

test('photo save, read, data URL and remove', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const meta = data.savePhoto(jpeg, 'image/jpeg');
  assert.deepEqual(data.readPhoto().data, jpeg);
  assert.equal(data.readPhotoMeta().updatedAt, meta.updatedAt);
  assert.match(data.photoDataUrl(), /^data:image\/jpeg;base64,/);
  assert.equal(JSON.parse(readFileSync(join(dir, 'photo.json'), 'utf8')).type, 'image/jpeg');
  data.savePhoto(Buffer.from('RIFF\0\0\0\0WEBPVP8 '), 'image/webp');
  assert.equal(data.photoDataUrl(), null, 'share cards skip WebP');
  data.removePhoto();
  assert.equal(data.readPhoto(), null);
});
