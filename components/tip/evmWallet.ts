// EVM sends from the visitor's own wallet (loaded only when they connect one). The wallet signs and uses its own RPC;
// this page only asks it to switch to the right chain and to send ETH/POL or call USDC's transfer().
import { createWalletClient, custom, erc20Abi, getAddress, type Chain as ViemChain } from 'viem';
import { arbitrum, base, baseSepolia, mainnet, optimism, polygon } from 'viem/chains';
import type { Chain, Token } from '@/lib/tip/chains';
import type { Eip1193 } from './detect';

const VIEM: Record<string, ViemChain> = { mainnet, base, arbitrum, optimism, polygon, baseSepolia };

export async function connectEvm(provider: Eip1193): Promise<{ account: string; chainId: number }> {
  const accounts = (await provider.request({ method: 'eth_requestAccounts' })) as string[];
  if (!accounts?.[0]) throw new Error('The wallet shared no account.');
  const chainId = Number(await provider.request({ method: 'eth_chainId' }));
  return { account: getAddress(accounts[0]), chainId };
}

const code = (e: any): number | undefined => e?.code ?? e?.cause?.code ?? e?.cause?.cause?.code;

export async function sendEvm(opts: { provider: Eip1193; account: string; chain: Chain; token: Token; to: string; units: bigint }): Promise<string> {
  const vchain = VIEM[opts.chain.viem || ''];
  if (!vchain || vchain.id !== opts.chain.chainId) throw new Error('Unknown chain.');
  const client = createWalletClient({ chain: vchain, transport: custom(opts.provider) });
  const account = getAddress(opts.account);
  const to = getAddress(opts.to);

  if (Number(await opts.provider.request({ method: 'eth_chainId' })) !== vchain.id) {
    try {
      await client.switchChain({ id: vchain.id });
    } catch (e) {
      if (code(e) !== 4902 && !/unrecognized|not been added|unknown chain/i.test(String((e as Error)?.message))) throw e;
      await client.addChain({ chain: vchain });
      await client.switchChain({ id: vchain.id });
    }
  }
  // viem checks the wallet is really on `chain` before sending, so a send can't land on the wrong network.
  if (opts.token.address) {
    return client.writeContract({ account, chain: vchain, address: getAddress(opts.token.address), abi: erc20Abi, functionName: 'transfer', args: [to, opts.units] });
  }
  return client.sendTransaction({ account, chain: vchain, to, value: opts.units });
}

/** A wallet's error in plain words. */
export function evmError(e: unknown): string {
  if (code(e) === 4001 || /user (rejected|denied)/i.test(String((e as Error)?.message))) return 'You cancelled it in the wallet. Nothing was sent.';
  if (/insufficient funds|exceeds balance/i.test(String((e as Error)?.message))) return 'Not enough balance (or gas) for that amount.';
  return (e as { shortMessage?: string })?.shortMessage || 'The wallet could not send it. Nothing was charged.';
}
