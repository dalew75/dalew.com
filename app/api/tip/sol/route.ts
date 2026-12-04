// A recent Solana blockhash, the one thing a browser wallet send needs from the chain. The server asks a public RPC
// (TIP_SOLANA_RPC, else Solana's own) so the page never calls a third party itself; nothing about the visitor is
// sent, and one answer is shared by everyone for 15 s. Only this one read-only method exists here.
import { tipConfig } from '@/lib/tip/config';
import { hourlyLimiter, visitorIp } from '@/lib/tip/limit';

export const dynamic = 'force-dynamic';

const limited = hourlyLimiter(30, 600);
let cached: { at: number; network: string; body: { blockhash: string; lastValidBlockHeight: number } } | null = null;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function POST(req: Request) {
  const cfg = tipConfig();
  if (!cfg.solana) return json(404, { error: 'Solana tips are not set up.' });
  const ip = visitorIp(req);
  if (!ip) return json(503, { error: 'Solana sends are unavailable right now.' });
  if (limited(ip)) return json(429, { error: 'Too many tries. Please wait a bit, or send to the address shown.' });

  if (cached && cached.network === cfg.network && Date.now() - cached.at < 15000) return json(200, cached.body);
  // TIP_SOLANA_RPC is a mainnet RPC only; the testnet preview always uses devnet.
  const rpc = cfg.network === 'testnet' ? 'https://api.devnet.solana.com' : process.env.TIP_SOLANA_RPC || 'https://api.mainnet-beta.solana.com';
  try {
    const r = await fetch(rpc, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getLatestBlockhash', params: [{ commitment: 'confirmed' }] }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    const out = await r.json();
    const v = out?.result?.value;
    if (typeof v?.blockhash !== 'string' || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v.blockhash) || !Number.isSafeInteger(v.lastValidBlockHeight)) {
      throw new Error('bad rpc answer');
    }
    cached = { at: Date.now(), network: cfg.network, body: { blockhash: v.blockhash, lastValidBlockHeight: v.lastValidBlockHeight } };
    return json(200, cached.body);
  } catch {
    return json(502, { error: 'Could not reach Solana right now. Please send to the address shown instead.' });
  }
}
