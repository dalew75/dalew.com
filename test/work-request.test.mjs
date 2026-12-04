// The shared Work With Me request (lib/work-request.mjs): parsing, the API check, and the submit call. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EMPTY, STEPS, checkRequest, nextStep, parseAnswer, parseConfirm, submitRequest } from '../lib/work-request.mjs';

const step = (k) => STEPS.find((s) => s.key === k);
const good = { kind: 'An app or site', need: 'A tool that tracks my orders', name: 'Ann', reach: 'ann@example.com', timeline: 'ASAP' };

test('options take a number or a name', () => {
  assert.deepEqual(parseAnswer(step('kind'), '2'), { value: 'An app or site' });
  assert.deepEqual(parseAnswer(step('kind'), ' not sure yet '), { value: 'Not sure yet' });
  assert.ok('hint' in parseAnswer(step('kind'), '9'));
  assert.ok('hint' in parseAnswer(step('kind'), ''));
});

test('free text needs a minimum and is cut to the limit', () => {
  assert.ok('hint' in parseAnswer(step('need'), 'short'));
  assert.equal(parseAnswer(step('need'), 'x'.repeat(5000)).value.length, 2000);
  assert.deepEqual(parseAnswer(step('name'), ' Ann '), { value: 'Ann' });
});

test('confirm and next step', () => {
  assert.equal(parseConfirm(''), 'send');
  assert.equal(parseConfirm('YES'), 'send');
  assert.equal(parseConfirm('n'), 'restart');
  assert.equal(parseConfirm('maybe'), null);
  assert.equal(nextStep(EMPTY), 0);
  assert.equal(nextStep({ ...EMPTY, kind: 'x', need: 'y' }), 2);
  assert.equal(nextStep({ ...EMPTY, kind: 'x' }, 2), 3, 'skips answered steps after the current one');
  assert.equal(nextStep(good), STEPS.length);
});

test('the API check accepts all three flavors and guards spam', () => {
  for (const via of ['guided', 'terminal', 'ssh']) assert.equal(checkRequest({ ...good, via, elapsed: 5000 }).ok.via, via);
  assert.equal(checkRequest({ ...good, via: 'other', elapsed: 5000 }).ok.via, 'guided');
  assert.deepEqual(checkRequest({ ...good, elapsed: 1000 }), { spam: true });
  assert.deepEqual(checkRequest({ ...good, elapsed: 5000, website: 'x' }), { spam: true });
  assert.ok('error' in checkRequest({ ...good, need: 'hi', elapsed: 5000 }));
  assert.equal(checkRequest({ ...good, name: 'A‮B\u0007', elapsed: 5000 }).ok.name, 'AB');
});

test('submitRequest sends the same body for every flavor', async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, headers: init.headers, body: JSON.parse(init.body) };
    return new Response(JSON.stringify({ ok: true, message: 'thanks' }), { status: 200 });
  };
  const r = await submitRequest({ ...EMPTY, need: 'something long enough', name: 'A', reach: 'a@b.cd' }, { via: 'ssh', elapsed: 4200.7, url: 'http://site/api/contact', headers: { 'x-real-ip': '1.2.3.4' }, fetchImpl });
  assert.deepEqual(r, { ok: true, message: 'thanks' });
  assert.equal(sent.url, 'http://site/api/contact');
  assert.equal(sent.headers['x-real-ip'], '1.2.3.4');
  assert.equal(sent.headers['content-type'], 'application/json');
  assert.deepEqual(sent.body, { kind: 'Not sure yet', need: 'something long enough', name: 'A', reach: 'a@b.cd', timeline: 'Exploring', via: 'ssh', elapsed: 4201, website: '' });
  assert.equal(checkRequest(sent.body).ok.via, 'ssh', 'what it sends passes the API check');
  const bad = await submitRequest(good, { via: 'guided', elapsed: 4000, fetchImpl: async () => new Response(JSON.stringify({ error: 'Too many' }), { status: 429 }) });
  assert.deepEqual(bad, { ok: false, error: 'Too many' });
  const down = await submitRequest(good, { via: 'guided', elapsed: 4000, fetchImpl: async () => { throw new Error('x'); } });
  assert.equal(down.ok, false);
});

test('the browser submit works where AbortSignal.timeout is missing (Safari before 16)', async () => {
  const orig = AbortSignal.timeout;
  AbortSignal.timeout = undefined;
  try {
    const r = await submitRequest(good, { via: 'guided', elapsed: 4000, fetchImpl: async (_u, init) => (assert.equal(init.signal, undefined), new Response('{"ok":true,"message":"ok"}')) });
    assert.equal(r.ok, true);
  } finally {
    AbortSignal.timeout = orig;
  }
});

test('IPv6 visitors are limited per /64, IPv4 per address', async () => {
  const { ipKey } = await import('../ssh/server.mjs');
  assert.equal(ipKey('::ffff:1.2.3.4'), '1.2.3.4');
  assert.equal(ipKey('2001:db8:1:2:aaaa::1'), '2001:db8:1:2::/64');
  assert.equal(ipKey('2001:0db8:0001:0002:ffff:1:2:3'), '2001:db8:1:2::/64');
  assert.equal(ipKey('2001:db8::1'), '2001:db8:0:0::/64');
});

test('markdown becomes terminal text with full links', async () => {
  const { toText } = await import('../lib/terminal-text.ts');
  assert.equal(toText('## Hi\n**Bold** and _em_ [Chat](/projects/chat) [https://x.com](https://x.com)\n\n\n\nend', 'https://dalew.com'), '# Hi\nBold and em Chat (https://dalew.com/projects/chat) https://x.com\n\nend');
});

test('the reach question wants the detail itself, not the word "email" or "phone"', () => {
  const reach = STEPS.find((s) => s.key === 'reach');
  for (const w of ['email', 'Phone', 'phone number', 'LinkedIn', 'e-mail']) assert.match(parseAnswer(reach, w).hint, /type the address or number itself/);
  assert.equal(parseAnswer(reach, 'ann@example.com').value, 'ann@example.com');
  assert.equal(parseAnswer(reach, '555 123 4567').value, '555 123 4567');
});
