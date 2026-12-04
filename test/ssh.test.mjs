// The SSH app (ssh/server.mjs + ssh/session.mjs) end to end: a real SSH client, a fake site behind it. Run: npm test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ssh2 from 'ssh2';
import { start } from '../ssh/server.mjs';
import { createSession } from '../ssh/session.mjs';
import { checkRequest } from '../lib/work-request.mjs';

const posts = [];
const site = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/api/terminal') return res.end(JSON.stringify({ about: '# Short\nI build things.', now: 'Building chat.', nowUpdated: '2026-12-04', projects: [{ title: 'Chat', status: 'live', blurb: 'A messenger', url: 'https://dalew.com/projects/chat' }], links: [{ label: 'GitHub', href: 'https://github.com/dalew75' }] }));
    if (req.url === '/api/contact') {
      posts.push({ ip: req.headers['x-real-ip'], body: JSON.parse(body) });
      return res.end(JSON.stringify({ ok: true, message: 'Thanks, I got it.' }));
    }
    res.statusCode = 404;
    res.end('{}');
  });
});
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const siteUrl = `http://127.0.0.1:${site.address().port}`;
const server = start({ port: 0, bind: '127.0.0.1', siteUrl, hostKey: join(mkdtempSync(join(tmpdir(), 'dalew-ssh-')), 'key'), quiet: true, limits: { perIp: 2 } });
await new Promise((r) => (server.listening ? r() : server.once('listening', r)));
const port = server.address().port;
after(() => {
  server.close();
  site.close();
});

function connect(username = 'anyone') {
  return new Promise((resolve, reject) => {
    const c = new ssh2.Client();
    let ready = false;
    c.on('ready', () => ((ready = true), resolve(c)))
      .on('error', reject)
      .on('close', () => ready || reject(new Error('closed before ready')))
      .connect({ host: '127.0.0.1', port, username, readyTimeout: 5000 });
  });
}
const waitFor = async (get, re, ms = 4000) => {
  const t = Date.now();
  while (!re.test(get())) {
    if (Date.now() - t > ms) throw new Error(`timed out waiting for ${re}; got:\n${get()}`);
    await new Promise((r) => setTimeout(r, 20));
  }
};
const shell = (c) => new Promise((res, rej) => c.shell({ term: 'xterm', cols: 80, rows: 24 }, (e, s) => (e ? rej(e) : res(s))));

test('any user name gets in, sees the banner, help and content', async () => {
  const c = await connect('whoever');
  const sh = await shell(c);
  let out = '';
  sh.on('data', (d) => (out += d));
  await waitFor(() => out, /work-with-me/);
  sh.write('help\r');
  await waitFor(() => out, /where to find me/);
  sh.write('now\r');
  await waitFor(() => out, /Building chat\.[\s\S]*updated 2026-12-04/);
  sh.write('rm -rf /\r');
  await waitFor(() => out, /not that kind of shell/);
  sh.write('exit\r');
  await new Promise((r) => sh.on('close', r));
  c.end();
});

test('work-with-me over SSH posts the shared request with the visitor IP', async () => {
  const c = await connect('');
  const sh = await shell(c);
  let out = '';
  sh.on('data', (d) => (out += d));
  await waitFor(() => out, /\$ /);
  sh.write('work-with-me\r');
  await waitFor(() => out, /\[4\] Not sure yet/);
  sh.write('7\r');
  await waitFor(() => out, /type 1-4/);
  sh.write('1\r');
  await waitFor(() => out, /what's slowing you down/);
  sh.write('My weekly reports take hours\r');
  await waitFor(() => out, /your name/);
  sh.write('Ann\r');
  await waitFor(() => out, /reach you/);
  sh.write('email\r');
  await waitFor(() => out, /type the address or number itself/);
  sh.write('ann@example.com\r');
  await waitFor(() => out, /timeline\?/);
  sh.write('ASAP\r');
  await waitFor(() => out, /send\? \[Y\/n\]/);
  sh.write('\r');
  await waitFor(() => out, /Thanks, I got it\./);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].ip, '127.0.0.1');
  assert.deepEqual({ ...posts[0].body, elapsed: 0 }, { kind: 'Automate a chore', need: 'My weekly reports take hours', name: 'Ann', reach: 'ann@example.com', timeline: 'ASAP', via: 'ssh', elapsed: 0, website: '' });
  sh.end();
  c.end();
});

test('exec prints one command and leaves', async () => {
  const c = await connect();
  const out = await new Promise((res, rej) =>
    c.exec('projects', (e, s) => {
      if (e) return rej(e);
      let o = '';
      s.on('data', (d) => (o += d)).on('close', () => res(o));
    }),
  );
  assert.match(out, /Chat {2}· live/);
  assert.doesNotMatch(out, /\x1b\[/, 'no colors without a terminal');
  c.end();
});

test('port forwarding and sftp are refused', async () => {
  const c = await connect();
  await assert.rejects(new Promise((res, rej) => c.forwardOut('127.0.0.1', 1, '127.0.0.1', site.address().port, (e, s) => (e ? rej(e) : res(s)))));
  await assert.rejects(new Promise((res, rej) => c.sftp((e, s) => (e ? rej(e) : res(s)))));
  c.end();
});

test('too many connections from one address are turned away', async () => {
  await new Promise((r) => setTimeout(r, 200)); // earlier tests' connections close
  const a = await connect();
  const b = await connect();
  await assert.rejects(connect());
  a.end();
  b.end();
});

test('a session timed like a person passes the real API check; ctrl-c cancels', async () => {
  let t = 0;
  let sent;
  const lines = [];
  const s = createSession({ write: (x) => lines.push(x), end() {}, ip: '9.9.9.9', siteUrl: 'http://x', pty: true, now: () => t, fetchImpl: async (u, init) => ((sent = JSON.parse(init.body)), new Response('{"ok":true,"message":"ok"}')) });
  s.start();
  await s.onData(Buffer.from('work-with-me\r'));
  await s.onData(Buffer.from('\x03'));
  assert.match(lines.join(''), /cancelled\. nothing was sent/);
  await s.onData(Buffer.from('work-with-me\r2\rI need a booking site please\rBo\rbo@example.com\r3\r'));
  t = 45000;
  await s.onData(Buffer.from('y\r'));
  assert.equal(sent.elapsed, 45000);
  assert.equal(checkRequest(sent).ok.kind, 'An app or site');
  assert.equal(checkRequest(sent).ok.timeline, 'Exploring');
});

test('a socket that never speaks SSH, and a login that never opens a terminal, are both dropped', async () => {
  const quick = start({ port: 0, bind: '127.0.0.1', siteUrl, hostKey: join(mkdtempSync(join(tmpdir(), 'dalew-ssh-')), 'key'), quiet: true, limits: { handshakeMs: 300, noSessionMs: 300 } });
  await new Promise((r) => (quick.listening ? r() : quick.once('listening', r)));
  const { createConnection } = await import('node:net');
  const raw = createConnection(quick.address().port, '127.0.0.1');
  raw.resume(); // read the server's version line, or 'close' never fires here
  const t0 = Date.now();
  await new Promise((r) => raw.on('close', r).on('error', r));
  assert.ok(Date.now() - t0 < 3000, 'silent socket closed by the handshake deadline');
  const c = new ssh2.Client();
  await new Promise((res, rej) => c.on('ready', res).on('error', rej).connect({ host: '127.0.0.1', port: quick.address().port, username: 'x' }));
  await new Promise((r) => c.on('close', r));
  quick.close();
});

test('a stray escape never swallows Enter or ctrl-d', async () => {
  let ended = false;
  const lines = [];
  const s = createSession({ write: (x) => lines.push(x), end: () => (ended = true), ip: '1.1.1.1', siteUrl: 'http://x', pty: true, fetchImpl: async () => new Response('{}', { status: 500 }) });
  await s.start();
  await s.onData(Buffer.from('\x1b[12;help\r'));
  assert.match(lines.join(''), /command not found: elp/, 'the sequence ends at its letter ("h"); the rest and Enter still count');
  await s.onData(Buffer.from('\x1b[12\rhelp\r'));
  assert.match(lines.join(''), /where to find me/, 'Enter inside an unfinished sequence ends it and still counts');
  await s.onData(Buffer.from('\x1b[' + '9'.repeat(10000) + '\x15')); // capped at 16, the rest is typed; ctrl-u clears
  await s.onData(Buffer.from('\x1b[99\x04'));
  assert.ok(ended, 'ctrl-d still leaves after an unfinished sequence');
});

test('site text cannot send control sequences to a visitor', async () => {
  const lines = [];
  const s = createSession({ write: (x) => lines.push(x), end() {}, ip: '1.1.1.1', siteUrl: 'http://x', pty: false, fetchImpl: async () => new Response(JSON.stringify({ about: 'hi \x1b]52;c;ZXZpbA==\x07there' })) });
  await s.once('about');
  assert.doesNotMatch(lines.join(''), /\x1b|\x07/);
  assert.match(lines.join(''), /hi \]52;c;ZXZpbA==there/);
});
