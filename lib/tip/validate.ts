// Address checks for the tip wallet's public addresses. A bad or mistyped address hides that option rather than
// showing it. Server and tests; no '@/' imports, so `node --test` can load it directly.
import { getAddress } from 'viem';
import { PublicKey } from '@solana/web3.js';

/** Checksummed EVM address, or null. Mixed case must already be a valid checksum (catches typos). */
export function evmAddress(s: unknown): string | null {
  if (typeof s !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(s)) return null;
  try {
    const out = getAddress(s);
    if (s !== s.toLowerCase() && s.slice(2) !== s.slice(2).toUpperCase() && out !== s) return null;
    return out;
  } catch {
    return null;
  }
}

/** A Solana wallet address (base58, 32 bytes, on the curve: an ordinary key, not a program account), or null. */
export function solanaAddress(s: unknown): string | null {
  if (typeof s !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return null;
  try {
    const key = new PublicKey(s);
    return PublicKey.isOnCurve(key.toBytes()) && key.toBase58() === s ? s : null;
  } catch {
    return null;
  }
}
