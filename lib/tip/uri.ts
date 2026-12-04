// Amounts and payment links for the /tip page. Pure functions, no imports, so the browser and the tests share them.

/**
 * "0.05" → 50000n for 6 decimals. Plain decimals only (no signs, exponents or commas); more decimals than the token
 * has, zero, or an empty string → null.
 */
export function parseAmount(text: string, decimals: number): bigint | null {
  const m = /^(\d{0,18})(?:\.(\d*))?$/.exec(text.trim());
  if (!m || (m[1] === '' && !m[2])) return null;
  const frac = m[2] || '';
  if (frac.length > decimals) return null;
  const units = BigInt(m[1] || '0') * BigInt(10) ** BigInt(decimals) + BigInt((frac + '0'.repeat(decimals)).slice(0, decimals) || '0');
  return units > BigInt(0) ? units : null;
}

/** 50000n, 6 → "0.05" (no trailing zeros). */
export function formatUnits(units: bigint, decimals: number): string {
  const s = units.toString().padStart(decimals + 1, '0');
  const whole = s.slice(0, s.length - decimals);
  const frac = s.slice(s.length - decimals).replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole;
}

export type UriInput = {
  family: 'btc' | 'evm' | 'sol';
  address: string;
  chainId?: number;
  /** Token contract/mint; absent = native coin. */
  token?: string;
  decimals: number;
  /** Smallest units; absent = let the payer choose. */
  units?: bigint | null;
};

/**
 * The link a wallet opens or a QR code carries: BIP21 (bitcoin:), EIP-681 (ethereum:) or Solana Pay (solana:).
 * EVM with no amount → the bare address, which every wallet accepts; EIP-681 token transfers need an amount.
 */
export function paymentUri(p: UriInput): string {
  const amount = p.units ? formatUnits(p.units, p.decimals) : '';
  if (p.family === 'btc') return `bitcoin:${p.address}${amount ? `?amount=${amount}` : ''}`;
  if (p.family === 'sol') {
    const q = new URLSearchParams();
    if (amount) q.set('amount', amount);
    if (p.token) q.set('spl-token', p.token);
    q.set('label', 'Dale Wiggins');
    q.set('message', 'Thanks for the tip!');
    return `solana:${p.address}?${q.toString().replace(/\+/g, '%20')}`;
  }
  if (!p.units) return p.address;
  if (p.token) return `ethereum:${p.token}@${p.chainId}/transfer?address=${p.address}&uint256=${p.units}`;
  return `ethereum:${p.address}@${p.chainId}?value=${p.units}`;
}
