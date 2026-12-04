// One visitor's terminal session for `ssh dalew.com`: a small shell (help, work-with-me, about, now, projects, links)
// with its own line editor. No network code here (ssh/server.mjs wires it to SSH), so tests drive it directly.
// The work-with-me questions, parsing and submit call are the web form's own (lib/work-request.mjs).
import { StringDecoder } from 'node:string_decoder';
import { EMPTY, STEPS, nextStep, parseAnswer, parseConfirm, submitRequest } from '../lib/work-request.mjs';

const C = { reset: '\x1b[0m', dim: '\x1b[2m', bold: '\x1b[1m', cyan: '\x1b[36m', green: '\x1b[92m', yellow: '\x1b[33m', red: '\x1b[31m' };
const MAX_LINE = 2000;

export const COMMANDS = [
  ['work-with-me', 'tell me what you need (a few questions, then it comes straight to me)'],
  ['about', 'who I am, the short version'],
  ['now', "what I'm building right now"],
  ['projects', 'things I have built'],
  ['links', 'where to find me'],
  ['clear', 'clear the screen'],
  ['exit', 'leave'],
];
const ALIASES = { hire: 'work-with-me', contact: 'work-with-me', work: 'work-with-me', '?': 'help', quit: 'exit', q: 'exit', bye: 'exit', logout: 'exit', ls: 'help', whoami: 'about', cls: 'clear' };
/** Commands that just print, so `ssh dalew.com now` works without a session. */
export const PRINT_COMMANDS = ['help', 'about', 'now', 'projects', 'links'];

/** Wraps text to `width`, keeping line breaks; list items ("- ") get a hanging indent. */
export function wrap(text, width) {
  const out = [];
  for (const line of String(text).split('\n')) {
    const indent = /^(\s*)([-*] |\d+\. )?/.exec(line)[0].length;
    const pad = ' '.repeat(Math.min(indent, 8));
    let cur = '';
    for (const word of line.trimEnd().split(' ')) {
      if (cur && (cur + ' ' + word).length > width) {
        out.push(cur);
        cur = pad + word;
      } else cur = cur ? cur + ' ' + word : word;
    }
    out.push(cur);
  }
  return out.join('\n');
}

/**
 * @param {{ write: (s: string) => void, end: () => void, ip: string, siteUrl: string, pty: boolean, cols?: number,
 *   label?: string, fetchImpl?: typeof fetch, now?: () => number }} o
 */
export function createSession(o) {
  const now = o.now || Date.now;
  const color = o.pty;
  const paint = (c, s) => (color ? c + s + C.reset : s);
  let cols = o.cols || 80;
  const width = () => Math.max(30, Math.min(cols, 100) - 2);
  const nl = o.pty ? '\r\n' : '\n';
  const out = (s = '') => o.write(String(s).replace(/\r?\n/g, nl) + nl);

  // Input state: one line at a time; escape sequences (arrow keys) are read whole and mostly ignored.
  const decoder = new StringDecoder('utf8');
  let line = '';
  let esc = ''; // inside an escape sequence
  let skipLF = false; // \r\n from a client counts as one Enter
  let busy = false; // sending: input ignored
  let closed = false;

  // Mode: the shell, or the work-with-me questions (step = STEPS.length means "send?").
  /** @type {null | { a: typeof EMPTY, step: number, started: number }} */
  let ask = null;

  let site = { at: 0, data: null };
  async function content() {
    if (site.data && now() - site.at < 60000) return site.data;
    try {
      const r = await (o.fetchImpl || fetch)(o.siteUrl + '/api/terminal', { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(String(r.status));
      site = { at: now(), data: await r.json() };
      return site.data;
    } catch {
      return site.data; // stale is better than nothing; null when never fetched
    }
  }

  const prompt = () => {
    if (closed) return;
    if (!ask) o.write(paint(C.green, '$ ') + line);
    else o.write(paint(C.green, '  > ') + line);
  };

  function banner() {
    const w = width();
    out();
    out('  ' + paint(C.bold, 'Dale Wiggins') + paint(C.dim, '  // builder') + (o.label ? paint(C.yellow, `  [${o.label}]`) : ''));
    out(paint(C.dim, wrap("  Tell me the problem. I'll build the thing that fixes it.", w)));
    out();
    out(`  type ${paint(C.cyan, 'help')}           to see what's here`);
    out(`       ${paint(C.cyan, 'work-with-me')}   to tell me what you need`);
    out();
  }

  function help() {
    out();
    for (const [c, d] of COMMANDS) out('  ' + paint(C.cyan, c.padEnd(14)) + wrap(d, width() - 16).replace(/\n/g, '\n' + ' '.repeat(16)));
    out();
    out(paint(C.dim, '  also on the web: https://dalew.com'));
    out();
  }

  // Site text is owner-written, but never let it send terminal control sequences to a visitor (keeps \n and \t).
  const safe = (v) => String(v ?? '').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '');

  async function show(cmd) {
    const d = await content();
    if (!d) return out(paint(C.red, "  can't reach the site right now. try again in a minute, or visit https://dalew.com"));
    const w = width();
    const block = (t) => out(wrap(t, w - 2).replace(/^/gm, '  '));
    out();
    if (cmd === 'about') block(safe(d.about) || 'Nothing here yet.');
    if (cmd === 'now') {
      block(safe(d.now) || 'Nothing here yet.');
      if (d.nowUpdated) out(paint(C.dim, `\n  updated ${safe(d.nowUpdated)}`));
    }
    if (cmd === 'projects') {
      for (const p of d.projects || []) {
        out('  ' + paint(C.bold, safe(p.title)) + (p.status ? paint(C.dim, `  · ${safe(p.status)}`) : ''));
        if (p.blurb) out(wrap(safe(p.blurb), w - 4).replace(/^/gm, '    '));
        out(paint(C.dim, '    ' + safe(p.url)));
        out();
      }
    }
    if (cmd === 'links') for (const l of d.links || []) out('  ' + safe(l.label).padEnd(10) + ' ' + paint(C.cyan, safe(l.href)));
    out();
  }

  // ---- work-with-me ----
  function askStep() {
    const s = STEPS[ask.step];
    if (!s) {
      out();
      for (const st of STEPS) out(paint(C.dim, `  ${st.key.padEnd(9)}`) + wrap(ask.a[st.key], width() - 11).replace(/\n/g, '\n' + ' '.repeat(11)));
      out(paint(C.cyan, '\n> send? [Y/n]'));
      return;
    }
    out(paint(C.cyan, '> ' + s.ask));
    if (s.options) s.options.forEach((opt, i) => out(`  [${i + 1}] ${opt}`));
  }

  function startAsk() {
    ask = { a: { ...EMPTY }, step: 0, started: now() };
    out();
    out(paint(C.dim, '  a few quick questions. it goes only to me (Dale), nothing is shared.'));
    out(paint(C.dim, '  type "back" for the previous question, ctrl-c to cancel.'));
    out();
    askStep();
  }

  async function answer(raw) {
    const s = STEPS[ask.step];
    if (/^back$/i.test(raw.trim())) {
      if (ask.step > 0) ask.step -= 1;
      return askStep();
    }
    if (!s) {
      const c = parseConfirm(raw);
      if (c === 'restart') {
        ask = { ...ask, a: { ...EMPTY }, step: 0 };
        out(paint(C.dim, '  ok, from the top.'));
        return askStep();
      }
      if (c !== 'send') return out(paint(C.yellow, '  ! type y to send, n to start over'));
      busy = true;
      out(paint(C.dim, '  sending...'));
      const res = await submitRequest(ask.a, { via: 'ssh', elapsed: now() - ask.started, url: o.siteUrl + '/api/contact', headers: { 'x-real-ip': o.ip }, fetchImpl: o.fetchImpl });
      busy = false;
      if (res.ok) {
        out(paint(C.green, '  ✓ ' + res.message));
        ask = null;
      } else out(paint(C.red, '  ! ' + res.error) + paint(C.dim, '  (enter to try again, n to start over)'));
      out();
      return;
    }
    const r = parseAnswer(s, raw);
    if ('hint' in r) return out(paint(C.yellow, '  ! ' + r.hint));
    ask.a[s.key] = r.value;
    ask.step = nextStep(ask.a, ask.step);
    askStep();
  }

  // ---- the shell ----
  async function run(input) {
    let cmd = input.trim().toLowerCase().replace(/^\.\//, '');
    cmd = ALIASES[cmd] || cmd;
    if (!cmd) return;
    if (cmd === 'help') return help();
    if (cmd === 'work-with-me') return startAsk();
    if (['about', 'now', 'projects', 'links'].includes(cmd)) return show(cmd);
    if (cmd === 'clear') return o.write(o.pty ? '\x1b[2J\x1b[H' : '');
    if (cmd === 'exit') {
      out(paint(C.dim, 'bye. https://dalew.com'));
      return close();
    }
    if (/^(sudo|rm|cd|cat|vim?|nano|ssh|curl|wget|bash|sh)\b/.test(cmd)) return out(`${cmd.split(' ')[0]}: nice try. this is not that kind of shell. type ${paint(C.cyan, 'help')}`);
    out(`command not found: ${input.trim().slice(0, 40)}. type ${paint(C.cyan, 'help')}`);
  }

  function close() {
    if (closed) return;
    closed = true;
    o.end();
  }

  async function enter() {
    const v = line;
    line = '';
    if (o.pty) o.write('\r\n');
    busy = true;
    try {
      if (ask) await answer(v);
      else await run(v);
    } finally {
      busy = false;
    }
    prompt();
  }

  function cancel() {
    line = '';
    if (ask) {
      ask = null;
      out(o.pty ? '^C' : '');
      out(paint(C.dim, '  cancelled. nothing was sent.'));
    } else if (o.pty) o.write('^C\r\n');
    prompt();
  }

  /** Raw bytes from the visitor. */
  async function onData(buf) {
    if (closed) return;
    for (const ch of decoder.write(buf)) {
      if (esc) {
        if (ch < ' ' || ch === '\x7f') {
          // A control key (Enter, ctrl-c, ctrl-d...) ends any unfinished sequence and still counts below.
          esc = '';
        } else {
          esc += ch;
          // CSI (ESC [) and SS3 (ESC O) end on a letter or ~; ESC + any other char ends there. Capped at 16.
          const done = (esc.length === 2 && ch !== '[' && ch !== 'O') || (esc.length > 2 && /[@-~]/.test(ch));
          if (done && (esc === '\x1b[A' || esc === '\x1bOA') && ask && !line && !busy) {
            // up arrow on an empty answer: back one question
            if (ask.step > 0) ask.step -= 1;
            o.write(o.pty ? '\r\x1b[K' : '');
            askStep();
            prompt();
          }
          if (done || esc.length > 16) esc = '';
          continue;
        }
      }
      if (skipLF && ch === '\n') {
        skipLF = false;
        continue;
      }
      skipLF = false;
      if (ch === '\x1b') {
        esc = ch;
        continue;
      }
      if (busy) continue;
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r') skipLF = true;
        await enter();
      } else if (ch === '\x03') cancel(); // ctrl-c
      else if (ch === '\x04') {
        if (!line) {
          if (o.pty) o.write('\r\n');
          return close();
        }
      } else if (ch === '\x7f' || ch === '\b') {
        if (line) {
          line = [...line].slice(0, -1).join('');
          if (o.pty) o.write('\b \b');
        }
      } else if (ch === '\x15') {
        // ctrl-u: clear the line
        if (o.pty) o.write('\r\x1b[K');
        line = '';
        prompt();
      } else if (ch === '\x0c') {
        // ctrl-l
        if (o.pty) o.write('\x1b[2J\x1b[H');
        prompt();
      } else if (ch >= ' ' || ch === '\t') {
        if (line.length >= MAX_LINE) continue;
        const c = ch === '\t' ? ' ' : ch;
        line += c;
        if (o.pty) o.write(c);
      }
      if (closed) return;
    }
  }

  return {
    async start(initial) {
      banner();
      if (initial) await run(initial);
      prompt();
    },
    onData,
    resize(c) {
      cols = c || cols;
    },
    /** Non-interactive: print one command's output (for `ssh dalew.com now`). */
    async once(cmd) {
      const c = ALIASES[cmd] || cmd;
      if (PRINT_COMMANDS.includes(c)) await run(c);
      else out(`try: ssh dalew.com   (then type ${c === 'work-with-me' ? 'work-with-me' : 'help'})`);
      close();
    },
    get closed() {
      return closed;
    },
  };
}
