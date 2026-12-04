// Solana sends from the visitor's own wallet (loaded only when they connect one). The page builds the transaction;
// the wallet signs and broadcasts it. The only chain read, a recent blockhash, comes from this site (/api/tip/sol).
import { Buffer } from 'buffer';
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from '@solana/web3.js';
import type { Token } from '@/lib/tip/chains';
import type { SolProvider } from './detect';

const TOKEN_PROGRAM = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const ATA_PROGRAM = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');

const ata = (owner: PublicKey, mint: PublicKey) =>
  PublicKey.findProgramAddressSync([owner.toBuffer(), TOKEN_PROGRAM.toBuffer(), mint.toBuffer()], ATA_PROGRAM)[0];

export async function connectSol(provider: SolProvider): Promise<{ account: string }> {
  const res = await provider.connect();
  const key = (res && 'publicKey' in res ? res.publicKey : provider.publicKey)?.toString();
  if (!key) throw new Error('The wallet shared no account.');
  return { account: new PublicKey(key).toBase58() };
}

export async function sendSol(opts: { provider: SolProvider; account: string; token: Token; to: string; units: bigint }): Promise<string> {
  const from = new PublicKey(opts.account);
  const to = new PublicKey(opts.to);
  const r = await fetch('/api/tip/sol', { method: 'POST' });
  const bh = await r.json();
  if (!r.ok) throw new Error(bh?.error || 'Could not reach Solana right now.');

  const tx = new Transaction({ feePayer: from, blockhash: bh.blockhash, lastValidBlockHeight: bh.lastValidBlockHeight });
  tx.add(...tipInstructions(from, to, opts.token, opts.units));
  const out = await opts.provider.signAndSendTransaction(tx);
  const sig = typeof out === 'string' ? out : out?.signature;
  if (!sig) throw new Error('The wallet returned no signature.');
  return sig;
}

/** The instructions of one tip: a SOL transfer, or (USDC) create-the-owner's-token-account-if-missing + transferChecked. */
export function tipInstructions(from: PublicKey, to: PublicKey, token: Token, units: bigint): TransactionInstruction[] {
  if (!token.address) return [SystemProgram.transfer({ fromPubkey: from, toPubkey: to, lamports: units })];
  return usdcInstructions(from, to, new PublicKey(token.address), token.decimals, units);
}

function usdcInstructions(from: PublicKey, to: PublicKey, mint: PublicKey, decimals: number, units: bigint): TransactionInstruction[] {
  {
    const source = ata(from, mint);
    const dest = ata(to, mint);
    const ixs: TransactionInstruction[] = [];
    // Create the owner's USDC account if it doesn't exist yet (idempotent: a no-op when it does; the sender pays the
    // small one-time rent), then transferChecked, which also checks the mint and decimals.
    ixs.push(
      new TransactionInstruction({
        programId: ATA_PROGRAM,
        keys: [
          { pubkey: from, isSigner: true, isWritable: true },
          { pubkey: dest, isSigner: false, isWritable: true },
          { pubkey: to, isSigner: false, isWritable: false },
          { pubkey: mint, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
          { pubkey: TOKEN_PROGRAM, isSigner: false, isWritable: false },
        ],
        data: Buffer.from([1]),
      }),
    );
    const data = Buffer.alloc(10);
    data.writeUInt8(12, 0); // TransferChecked
    data.writeBigUInt64LE(units, 1);
    data.writeUInt8(decimals, 9);
    ixs.push(
      new TransactionInstruction({
        programId: TOKEN_PROGRAM,
        keys: [
          { pubkey: source, isSigner: false, isWritable: true },
          { pubkey: mint, isSigner: false, isWritable: false },
          { pubkey: dest, isSigner: false, isWritable: true },
          { pubkey: from, isSigner: true, isWritable: false },
        ],
        data,
      }),
    );
    return ixs;
  }
}

export function solError(e: unknown): string {
  const msg = String((e as Error)?.message || e);
  if ((e as { code?: number })?.code === 4001 || /reject|denied|cancel/i.test(msg)) return 'You cancelled it in the wallet. Nothing was sent.';
  if (/insufficient|0x1\b/i.test(msg)) return 'Not enough balance (or SOL for the fee) for that amount.';
  return msg.length < 160 ? msg : 'The wallet could not send it. Nothing was charged.';
}
