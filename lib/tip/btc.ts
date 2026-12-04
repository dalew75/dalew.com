// Bitcoin receive addresses from an account-level extended PUBLIC key (zpub/vpub, BIP84 m/84'/coin'/0'). The server
// never holds the seed or any private key: it can make addresses but can't spend from them. Server-only.
import { HDKey } from '@scure/bip32';
import { NETWORK, TEST_NETWORK, p2wpkh } from '@scure/btc-signer';
import { createHash } from 'node:crypto';

// SLIP-132 version bytes. Private versions are listed only because HDKey wants a pair; a private key is refused.
// zpub/vpub only: they always mean a native SegWit (BIP84) account. An xpub/tpub could be a legacy account whose
// wallet would never look at these bc1q addresses.
const VERSIONS = [
  { prefix: 'zpub', testnet: false, versions: { public: 0x04b24746, private: 0x04b2430c } },
  { prefix: 'vpub', testnet: true, versions: { public: 0x045f1cf6, private: 0x045f18bc } },
];

export type BtcAccount = { key: HDKey; testnet: boolean; fingerprint: string };

/** Parses an account xpub/zpub/vpub/tpub. Anything else (a private key, garbage) → null: fail closed. */
export function parseAccountKey(text: string | undefined | null): BtcAccount | null {
  const s = (text || '').trim();
  const v = VERSIONS.find((x) => s.startsWith(x.prefix));
  if (!v) return null;
  try {
    const key = HDKey.fromExtendedKey(s, v.versions);
    if (key.privateKey || !key.publicKey || key.depth !== 3) return null; // account level only: m/84'/c'/a'
    return { key, testnet: v.testnet, fingerprint: createHash('sha256').update(s).digest('hex').slice(0, 16) };
  } catch {
    return null;
  }
}

/** Receive address i (m/84'/c'/a'/0/i), native SegWit (bc1q… / tb1q…). */
export function receiveAddress(account: BtcAccount, index: number): string {
  if (!Number.isSafeInteger(index) || index < 0 || index >= 0x80000000) throw new Error('bad index');
  const child = account.key.deriveChild(0).deriveChild(index);
  const out = p2wpkh(child.publicKey!, account.testnet ? TEST_NETWORK : NETWORK).address;
  if (!out) throw new Error('no address');
  return out;
}

export type Counter = { fingerprint: string; next: number };
export type CounterStore = { read(): Counter | null; write(c: Counter): void };

/**
 * Which address index a visitor gets. A returning visitor (cookie) keeps theirs; otherwise the next unused index,
 * unless this visitor or the whole site is over its hourly budget: then an index already handed out is reused, so a
 * bot can't push the counter far past what the owner's sweep scans. Address reuse only costs privacy, never funds.
 */
export function pickIndex(opts: {
  store: CounterStore;
  fingerprint: string;
  cookieIndex: number | null;
  overBudget: boolean;
  lastForVisitor: number | null;
  random?: () => number;
}): { index: number; fresh: boolean } {
  const saved = opts.store.read();
  const next = saved && saved.fingerprint === opts.fingerprint && Number.isSafeInteger(saved.next) && saved.next >= 0 ? saved.next : 0;
  const ci = opts.cookieIndex;
  if (ci !== null && Number.isSafeInteger(ci) && ci >= 0 && ci < next) return { index: ci, fresh: false };
  if (opts.overBudget && next > 0) {
    const last = opts.lastForVisitor;
    if (last !== null && last < next) return { index: last, fresh: false };
    const from = Math.max(0, next - 20);
    return { index: from + Math.floor((opts.random || Math.random)() * (next - from)), fresh: false };
  }
  opts.store.write({ fingerprint: opts.fingerprint, next: next + 1 });
  return { index: next, fresh: true };
}
