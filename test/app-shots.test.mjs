import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { approve, approvedThumbs, drop, parseShots, stageApproved } from '../bin/app-shots.mjs';

const fresh = () => {
  const dir = mkdtempSync(join(tmpdir(), 'app-shots-'));
  mkdirSync(join(dir, 'review'));
  return dir;
};

test('parseShots accepts loopback, public https and repo files', () => {
  const list = parseShots({ shots: { a: { url: 'http://127.0.0.1:3000/tv' }, b: { url: 'https://example.com/join', viewport: 'phone' }, c: { file: 'r/x.webp' } } });
  assert.deepEqual(list.map((s) => s.key), ['a', 'b', 'c']);
  assert.deepEqual(parseShots({ shots: { a: { url: 'http://127.0.0.1:1/', click: ['[aria-label="Close"]'] } } })[0].click, ['[aria-label="Close"]']);
  assert.throws(() => parseShots({ shots: { a: { url: 'http://127.0.0.1:1/', click: 'x' } } }));
});

test('no source list or local port lives in this public repo', () => {
  assert.equal(existsSync(new URL('../content/app-shots.json', import.meta.url)), false);
});

test('parseShots refuses LAN hosts, secret params and paths outside the projects folder', () => {
  assert.throws(() => parseShots({ shots: { a: { url: 'http://192.168.1.5:25760/tv' } } }));
  assert.throws(() => parseShots({ shots: { a: { url: 'http://127.0.0.1:25760/tv?k=abc' } } }));
  assert.throws(() => parseShots({ shots: { a: { url: 'https://x.example/?code=1' } } }));
  assert.throws(() => parseShots({ shots: { a: { file: '../secret.png' } } }));
  assert.throws(() => parseShots({ shots: { a: { file: '/etc/x.png' } } }));
  assert.throws(() => parseShots({ shots: { a: { file: 'repo/notes.txt' } } }));
  assert.throws(() => parseShots({ shots: { '../a': { file: 'r/a.png' } } }));
  assert.deepEqual(parseShots({ shots: { a: { file: 'r/a.png', viewport: 'phone' } } }), [{ key: 'a', file: 'r/a.png', viewport: 'phone' }]);
});

test('only approved pictures are staged; review ones never are', () => {
  const dir = fresh();
  writeFileSync(join(dir, 'review/ok.jpg'), 'ok-image');
  writeFileSync(join(dir, 'review/waiting.jpg'), 'private-image');
  approve(dir, ['ok']);
  const stage = mkdtempSync(join(tmpdir(), 'stage-'));
  assert.deepEqual(stageApproved(dir, stage, ['ok', 'waiting', 'other']), ['ok']);
  assert.deepEqual(readdirSync(stage), ['ok.jpg']);
});

test('a picture changed after approval is not sent; drop removes it', () => {
  const dir = fresh();
  writeFileSync(join(dir, 'review/a.jpg'), 'v1');
  approve(dir, ['a']);
  assert.equal(approvedThumbs(dir).length, 1);
  writeFileSync(join(dir, 'approved/a.jpg'), 'v2');
  assert.equal(approvedThumbs(dir).length, 0);
  drop(dir, ['a']);
  assert.deepEqual(readdirSync(join(dir, 'approved')), []);
});

test('approve refuses a key with nothing in review', () => {
  assert.throws(() => approve(fresh(), ['missing']));
});
