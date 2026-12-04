// Finds the visitor's browser wallets without loading any wallet library: EVM wallets announce themselves through
// EIP-6963 (MetaMask, Rabby, Coinbase…), Solana wallets inject a provider (Phantom, Solflare).

export type Eip1193 = { request(args: { method: string; params?: unknown }): Promise<unknown> };
export type SolProvider = {
  connect(): Promise<{ publicKey: { toString(): string } } | void>;
  disconnect?(): Promise<void>;
  publicKey?: { toString(): string } | null;
  signAndSendTransaction(tx: unknown): Promise<{ signature: string } | string>;
};

export type WalletOption =
  | { id: string; name: string; icon?: string; family: 'evm'; provider: Eip1193 }
  | { id: string; name: string; icon?: string; family: 'sol'; provider: SolProvider };

type Announce = CustomEvent<{ info: { uuid: string; name: string; icon?: string; rdns?: string }; provider: Eip1193 }>;

// Wallet icons arrive as data: URIs; anything else (a remote URL) is dropped so the page makes no outside requests.
const safeIcon = (icon?: string) => (icon && /^data:image\/(png|svg\+xml|webp|jpeg|gif)[;,]/.test(icon) ? icon : undefined);

export function findWallets(waitMs = 400): Promise<WalletOption[]> {
  return new Promise((resolve) => {
    const found: WalletOption[] = [];
    const seen = new Set<string>();
    const onAnnounce = (e: Event) => {
      const d = (e as Announce).detail;
      if (!d?.provider || typeof d.provider.request !== 'function' || seen.has(d.info?.rdns || d.info?.uuid)) return;
      seen.add(d.info.rdns || d.info.uuid);
      found.push({ id: d.info.uuid, name: d.info.name || 'Browser wallet', icon: safeIcon(d.info.icon), family: 'evm', provider: d.provider });
    };
    window.addEventListener('eip6963:announceProvider', onAnnounce);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    setTimeout(() => {
      window.removeEventListener('eip6963:announceProvider', onAnnounce);
      const w = window as unknown as Record<string, any>;
      // Older EVM wallets only set window.ethereum.
      if (!found.some((f) => f.family === 'evm') && typeof w.ethereum?.request === 'function') {
        found.push({ id: 'injected', name: w.ethereum.isMetaMask ? 'MetaMask' : 'Browser wallet', family: 'evm', provider: w.ethereum });
      }
      const sol: [string, string, SolProvider | undefined][] = [
        ['phantom', 'Phantom', w.phantom?.solana?.isPhantom ? w.phantom.solana : undefined],
        ['solflare', 'Solflare', w.solflare?.isSolflare ? w.solflare : undefined],
      ];
      for (const [id, name, p] of sol) {
        if (p && typeof p.signAndSendTransaction === 'function') found.push({ id: `sol-${id}`, name: `${name} (Solana)`, family: 'sol', provider: p });
      }
      resolve(found);
    }, waitMs);
  });
}

export const short = (a: string) => (a.length > 14 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a);
