// What the /tip page can offer, from two places. Server-only.
// - lib/tip/addresses.json (this public repo): the mainnet EVM and Solana addresses. Changes show in git history.
// - tip.json in DALEW_DATA_DIR (on the server, never in the repo): { "btcAccountKey": "zpub…" } for a new Bitcoin
//   address per visitor. The preview's own data dir can say { "testnet": true, "btcAccountKey": "vpub…",
//   "evm": "0x…", "solana": "…" } to try every flow with test coins; evm/solana there count only on testnet.
// Nothing set = that option is hidden. No seed or private key is ever read here.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { dataDir } from '@/lib/data';
import { evmAddress, solanaAddress } from '@/lib/tip/validate';
import { parseAccountKey, type BtcAccount } from '@/lib/tip/btc';
import { chainsFor, type Network } from '@/lib/tip/chains';
import repo from '@/lib/tip/addresses.json';

type ServerFile = { btcAccountKey?: string; testnet?: boolean; evm?: string; solana?: string };

export type TipConfig = {
  network: Network;
  evm: string | null;
  solana: string | null;
  btc: BtcAccount | null;
};

function serverFile(): ServerFile {
  try {
    const parsed = JSON.parse(readFileSync(join(dataDir(), 'tip.json'), 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function tipConfig(): TipConfig {
  const file = serverFile();
  const network: Network = file.testnet === true ? 'testnet' : 'mainnet';
  const btc = parseAccountKey(file.btcAccountKey);
  return {
    network,
    evm: evmAddress(network === 'testnet' ? file.evm : repo.evm),
    solana: solanaAddress(network === 'testnet' ? file.solana : repo.solana),
    // A testnet key on mainnet (or the reverse) would hand out addresses for the wrong network: hide Bitcoin instead.
    btc: btc && btc.testnet === (network === 'testnet') ? btc : null,
  };
}

/** The chains a visitor can pick: only those with an address set up. */
export function offeredChains(cfg: TipConfig) {
  return chainsFor(cfg.network).filter((c) => (c.family === 'btc' ? !!cfg.btc : c.family === 'evm' ? !!cfg.evm : !!cfg.solana));
}
