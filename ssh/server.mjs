// `ssh dalew.com`: a public SSH server that shows a small terminal app (ssh/session.mjs), never a shell. Anyone can
// connect with any user name and no password or key. Its own process and port, separate from the server's real sshd.
// Start it with ssh/main.mjs.
//
// Env:
//   DALEW_SSH_PORT      port to listen on (default 2222)
//   DALEW_SSH_BIND      address to listen on (default 0.0.0.0)
//   DALEW_SSH_HOST_KEY  host key file (default $DALEW_DATA_DIR/ssh_host_ed25519_key; created on first start)
//   DALEW_SITE_URL      the site, as this machine reaches it (default http://127.0.0.1:3000). The SSH app reads
//                       /api/terminal and posts work requests to /api/contact with the visitor's IP in X-Real-IP,
//                       so that address must reach the Next app directly (or a loopback-only nginx listener that
//                       passes X-Real-IP through), never the public nginx, which would overwrite it.
//   DALEW_SSH_LABEL     shown in the banner, e.g. "preview"
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { isIPv6 } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import ssh2 from 'ssh2';
import { createSession } from './session.mjs';

const { Server } = ssh2;

// Limits: one small box, so keep sessions few, short and bounded. Every limit counts from the raw TCP connection, so
// sockets that never finish (or never start) the SSH handshake count too.
export const LIMITS = {
  maxConnections: 60, // whole server, TCP connections
  perIp: 3, // open at once from one address (IPv6: one /64)
  newPerIpPerHour: 30, // new connections from one address in an hour
  handshakeMs: 20000, // from TCP connect to a finished SSH handshake
  noSessionMs: 30000, // logged in but no terminal opened yet
  idleMs: 10 * 60000, // no keystrokes
  sessionMs: 45 * 60000, // longest connection
  maxOutputBuffer: 256 * 1024, // output the visitor isn't reading; past it, drop them
  maxInputQueue: 64 * 1024, // input waiting while the app is busy; past it, drop them
};

function hostKey(file) {
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'dalew.com', '-f', file]);
  }
  return readFileSync(file);
}

/** Limits are per address; an IPv6 visitor gets a whole /64, so count it as one. */
export function ipKey(raw) {
  const ip = String(raw || '').replace(/^::ffff:/, '');
  if (!isIPv6(ip)) return ip;
  const [head, tail = ''] = ip.split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const full = [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t];
  return full.slice(0, 4).map((p) => p.toLowerCase().replace(/^0+(?=.)/, '')).join(':') + '::/64';
}

/** Starts the server. Returns the ssh2 Server (listening). */
export function start(opts = {}) {
  const env = process.env;
  const port = Number(opts.port ?? env.DALEW_SSH_PORT ?? 2222);
  const bind = opts.bind ?? env.DALEW_SSH_BIND ?? '0.0.0.0';
  const siteUrl = (opts.siteUrl ?? env.DALEW_SITE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  const label = opts.label ?? env.DALEW_SSH_LABEL ?? '';
  const keyFile = opts.hostKey ?? env.DALEW_SSH_HOST_KEY ?? join(resolve(env.DALEW_DATA_DIR || '.data'), 'ssh_host_ed25519_key');
  const limits = { ...LIMITS, ...(opts.limits || {}) };

  const open = new Map(); // ip key -> open TCP connections
  const recent = new Map(); // ip key -> [timestamps]

  const server = new Server({ hostKeys: [hostKey(keyFile)], ident: 'dalew.com', keepaliveInterval: 15000, keepaliveCountMax: 3 }, (client) => {
    const sock = client._sock;
    const ip = String(sock?.remoteAddress || '').replace(/^::ffff:/, '');
    const timers = [];
    const drop = () => sock?.destroy();
    client.on('close', () => timers.forEach(clearTimeout));
    client.on('error', drop);
    timers.push(setTimeout(drop, limits.sessionMs));

    // Anyone in, any user name: there is nothing behind this but the terminal app.
    client.on('authentication', (ctx) => ctx.accept());
    client.on('ready', () => {
      clearTimeout(sock?.dalewHandshake); // handshake done (the raw-socket deadline below)
      const noSession = setTimeout(drop, limits.noSessionMs);
      timers.push(noSession);
      let sessions = 0;
      client.on('session', (accept, reject) => {
        if (++sessions > 1) return reject(); // one terminal per connection
        clearTimeout(noSession);
        const channel = accept();
        let pty = null;
        let app = null;
        let started = false;
        let idle = null;
        const touch = (stream) => {
          clearTimeout(idle);
          idle = setTimeout(() => {
            try {
              stream.write('\r\n(closed after being idle)\r\n');
              stream.exit(0);
              stream.end();
            } catch {}
          }, limits.idleMs);
        };
        client.on('close', () => clearTimeout(idle));
        const attach = (acc, initial, interactive) => {
          // One shell or exec per session: a second request gets refused (acc() would return nothing).
          if (started || typeof acc !== 'function') return;
          const stream = acc();
          if (!stream) return;
          started = true;
          stream.on('error', () => {});
          app = createSession({
            write: (s) => {
              if (stream.destroyed || !stream.writable) return;
              stream.write(s);
              // A visitor who stops reading would make ssh2 buffer our output forever.
              if (stream.writableLength > limits.maxOutputBuffer) drop();
            },
            end: () => {
              try {
                stream.exit(0);
                stream.end();
              } catch {}
            },
            ip,
            siteUrl,
            label,
            pty: !!pty,
            cols: pty?.cols,
          });
          if (!interactive) return app.once(initial).catch(() => drop());
          touch(stream);
          // Input is handled in order; while the app waits (fetching, sending), it queues, up to a cap.
          let queued = 0;
          let queue = Promise.resolve().then(() => app.start(initial));
          stream.on('data', (buf) => {
            touch(stream);
            queued += buf.length;
            if (queued > limits.maxInputQueue) return drop();
            queue = queue
              .then(() => app.onData(buf))
              .catch(() => drop())
              .finally(() => {
                queued -= buf.length;
              });
          });
        };
        channel.on('pty', (acc, _rej, i) => {
          pty = { cols: i.cols, rows: i.rows };
          acc?.();
        });
        channel.on('window-change', (acc, _rej, i) => {
          app?.resize(i.cols);
          acc?.();
        });
        channel.on('env', (acc) => acc?.());
        channel.on('shell', (acc) => attach(acc, '', true));
        // `ssh dalew.com now` prints and leaves; `ssh -t dalew.com work-with-me` opens the app on that command.
        channel.on('exec', (acc, _rej, i) => attach(acc, String(i.command || '').trim().toLowerCase().slice(0, 40), !!pty));
        // No x11, agent or subsystems (sftp): refused.
        channel.on('x11', (_a, rej) => rej?.());
        channel.on('auth-agent', (_a, rej) => rej?.());
        channel.on('subsystem', (_a, rej) => rej?.());
      });
    });
    // Port forwarding: no listeners for 'tcpip' / 'request', so ssh2 refuses them.
  });
  server.maxConnections = limits.maxConnections; // ssh2 drops TCP connections past this, before any SSH bytes

  // Raw TCP, before ssh2 has seen a byte: per-address limits, and a deadline for finishing the handshake (a socket
  // that never sends its version line would otherwise stay open for good).
  server._srv.on('connection', (sock) => {
    if (sock.destroyed) return;
    const key = ipKey(sock.remoteAddress);
    const t = Date.now();
    const hits = (recent.get(key) || []).filter((x) => t - x < 3600000);
    hits.push(t);
    recent.delete(key);
    recent.set(key, hits);
    for (const k of recent.keys()) {
      if (recent.size <= 5000) break;
      recent.delete(k);
    }
    const n = open.get(key) || 0;
    if (n >= limits.perIp || hits.length > limits.newPerIpPerHour) return sock.destroy();
    open.set(key, n + 1);
    sock.once('close', () => {
      const left = (open.get(key) || 1) - 1;
      if (left) open.set(key, left);
      else open.delete(key);
    });
    // An absolute deadline (not an idle timeout, which a slow drip of bytes would keep resetting)
    sock.dalewHandshake = setTimeout(() => sock.destroy(), limits.handshakeMs);
    sock.once('close', () => clearTimeout(sock.dalewHandshake));
  });

  server.on('error', (e) => console.error('[dalew-ssh] server error:', e.message));
  server.listen(port, bind, () => {
    if (!opts.quiet) console.log(`[dalew-ssh] listening on ${bind}:${server.address().port}, site ${siteUrl}${label ? `, ${label}` : ''}`);
  });
  return server;
}
