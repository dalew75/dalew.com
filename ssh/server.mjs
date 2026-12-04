#!/usr/bin/env node
// `ssh dalew.com`: a public SSH server that shows a small terminal app (ssh/session.mjs), never a shell. Anyone can
// connect with any user name and no password or key. Its own process and port, separate from the server's real sshd.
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
import { dirname, join, resolve } from 'node:path';
import ssh2 from 'ssh2';
import { createSession } from './session.mjs';

const { Server } = ssh2;

// Limits: one small box, so keep sessions few, short and bounded.
export const LIMITS = {
  maxConnections: 60, // whole server
  perIp: 3, // open at once from one address
  newPerIpPerHour: 30, // new connections from one address in an hour
  handshakeMs: 20000, // to finish the SSH handshake
  idleMs: 10 * 60000, // no keystrokes
  sessionMs: 45 * 60000, // longest session
};

function hostKey(file) {
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true });
    execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'dalew.com', '-f', file]);
  }
  return readFileSync(file);
}

// client.end() only half-closes before the handshake, which leaves the other side waiting: close the socket outright.
const drop = (client) => (client._sock ? client._sock.destroy() : client.end());

/** Starts the server. Returns the ssh2 Server (listening). */
export function start(opts = {}) {
  const env = process.env;
  const port = Number(opts.port ?? env.DALEW_SSH_PORT ?? 2222);
  const bind = opts.bind ?? env.DALEW_SSH_BIND ?? '0.0.0.0';
  const siteUrl = (opts.siteUrl ?? env.DALEW_SITE_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '');
  const label = opts.label ?? env.DALEW_SSH_LABEL ?? '';
  const keyFile = opts.hostKey ?? env.DALEW_SSH_HOST_KEY ?? join(resolve(env.DALEW_DATA_DIR || '.data'), 'ssh_host_ed25519_key');
  const limits = { ...LIMITS, ...(opts.limits || {}) };

  const open = new Map(); // ip -> count
  const recent = new Map(); // ip -> [timestamps]
  let total = 0;

  const server = new Server({ hostKeys: [hostKey(keyFile)], ident: 'dalew.com' }, (client, info) => {
    const ip = String(info.ip || '').replace(/^::ffff:/, '');
    const t = Date.now();
    const hits = (recent.get(ip) || []).filter((x) => t - x < 3600000);
    hits.push(t);
    recent.delete(ip);
    recent.set(ip, hits);
    for (const k of recent.keys()) {
      if (recent.size <= 5000) break;
      recent.delete(k);
    }
    if (total >= limits.maxConnections || (open.get(ip) || 0) >= limits.perIp || hits.length > limits.newPerIpPerHour) {
      client.on('error', () => {});
      drop(client);
      return;
    }
    total += 1;
    open.set(ip, (open.get(ip) || 0) + 1);
    let done = false;
    const timers = [];
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      total -= 1;
      const n = (open.get(ip) || 1) - 1;
      if (n) open.set(ip, n);
      else open.delete(ip);
    };
    client.on('close', finish);
    client.on('error', () => client.end());
    timers.push(setTimeout(() => drop(client), limits.sessionMs));
    const handshake = setTimeout(() => drop(client), limits.handshakeMs);
    timers.push(handshake);

    // Anyone in, any user name: there is nothing behind this but the terminal app.
    client.on('authentication', (ctx) => ctx.accept());
    client.on('ready', () => {
      clearTimeout(handshake);
      let sessions = 0;
      client.on('session', (accept, reject) => {
        if (++sessions > 1) return reject(); // one terminal per connection
        const channel = accept();
        let pty = null;
        let app = null;
        let idle = null;
        const touch = (stream) => {
          clearTimeout(idle);
          idle = setTimeout(() => {
            try {
              stream.write('\r\n(closed after being idle)\r\n');
            } catch {}
            stream.exit(0);
            stream.end();
          }, limits.idleMs);
          timers.push(idle);
        };
        const attach = (stream, initial, interactive) => {
          app = createSession({
            write: (s) => {
              if (!stream.destroyed && stream.writable) stream.write(s);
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
          stream.on('error', () => {});
          if (!interactive) return app.once(initial);
          touch(stream);
          let queue = Promise.resolve();
          stream.on('data', (buf) => {
            touch(stream);
            queue = queue.then(() => app.onData(buf)).catch(() => {});
          });
          app.start(initial);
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
        channel.on('shell', (acc) => attach(acc(), '', true));
        // `ssh dalew.com now` prints and leaves; `ssh -t dalew.com work-with-me` opens the app on that command.
        channel.on('exec', (acc, _rej, i) => {
          const cmd = String(i.command || '').trim().toLowerCase().slice(0, 40);
          attach(acc(), cmd, !!pty);
        });
        // No x11, agent or subsystems (sftp): refused.
        channel.on('x11', (_a, rej) => rej?.());
        channel.on('auth-agent', (_a, rej) => rej?.());
        channel.on('subsystem', (_a, rej) => rej?.());
      });
    });
    // Port forwarding: no listeners for 'tcpip' / 'request', so ssh2 refuses them.
  });

  server.on('error', (e) => console.error('[dalew-ssh] server error:', e.message));
  server.listen(port, bind, () => {
    if (!opts.quiet) console.log(`[dalew-ssh] listening on ${bind}:${server.address().port}, site ${siteUrl}${label ? `, ${label}` : ''}`);
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]}`) start();
