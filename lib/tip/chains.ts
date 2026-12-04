// Chains and tokens the /tip page offers. Shared by the page (browser) and the server; no Node imports here.
// USDC addresses: Circle's official list, https://developers.circle.com/stablecoins/usdc-contract-addresses (checked
// 2026-12-04). Native USDC only, never bridged variants (USDC.e), so a tip is always the token Circle redeems.

export type Network = 'mainnet' | 'testnet';
export type Family = 'btc' | 'evm' | 'sol';

export type Token = {
  symbol: string;
  decimals: number;
  /** ERC-20 contract or SPL mint; absent = the chain's own coin. */
  address?: string;
};

export type Chain = {
  key: string;
  name: string;
  family: Family;
  /** EVM chain id (EIP-155). */
  chainId?: number;
  /** viem/chains export name, for adding or switching the chain in a wallet. */
  viem?: string;
  tokens: Token[];
  /** Transaction link; {tx} is replaced. */
  explorerTx: string;
  /** Address link; {address} is replaced. */
  explorerAddress: string;
};

const ETH: Token = { symbol: 'ETH', decimals: 18 };
const usdc = (address: string): Token => ({ symbol: 'USDC', decimals: 6, address });

const MAINNET: Chain[] = [
  { key: 'bitcoin', name: 'Bitcoin', family: 'btc', tokens: [{ symbol: 'BTC', decimals: 8 }], explorerTx: 'https://mempool.space/tx/{tx}', explorerAddress: 'https://mempool.space/address/{address}' },
  { key: 'ethereum', name: 'Ethereum', family: 'evm', chainId: 1, viem: 'mainnet', tokens: [ETH, usdc('0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48')], explorerTx: 'https://etherscan.io/tx/{tx}', explorerAddress: 'https://etherscan.io/address/{address}' },
  { key: 'base', name: 'Base', family: 'evm', chainId: 8453, viem: 'base', tokens: [ETH, usdc('0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913')], explorerTx: 'https://basescan.org/tx/{tx}', explorerAddress: 'https://basescan.org/address/{address}' },
  { key: 'arbitrum', name: 'Arbitrum', family: 'evm', chainId: 42161, viem: 'arbitrum', tokens: [ETH, usdc('0xaf88d065e77c8cC2239327C5EDb3A432268e5831')], explorerTx: 'https://arbiscan.io/tx/{tx}', explorerAddress: 'https://arbiscan.io/address/{address}' },
  { key: 'optimism', name: 'Optimism', family: 'evm', chainId: 10, viem: 'optimism', tokens: [ETH, usdc('0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85')], explorerTx: 'https://optimistic.etherscan.io/tx/{tx}', explorerAddress: 'https://optimistic.etherscan.io/address/{address}' },
  { key: 'polygon', name: 'Polygon', family: 'evm', chainId: 137, viem: 'polygon', tokens: [{ symbol: 'POL', decimals: 18 }, usdc('0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359')], explorerTx: 'https://polygonscan.com/tx/{tx}', explorerAddress: 'https://polygonscan.com/address/{address}' },
  { key: 'solana', name: 'Solana', family: 'sol', tokens: [{ symbol: 'SOL', decimals: 9 }, usdc('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')], explorerTx: 'https://solscan.io/tx/{tx}', explorerAddress: 'https://solscan.io/account/{address}' },
];

// Testnet: used when the server's tip.json says "testnet": true (the preview site), so a full send can be tried
// without real money.
const TESTNET: Chain[] = [
  { key: 'bitcoin', name: 'Bitcoin testnet4', family: 'btc', tokens: [{ symbol: 'tBTC', decimals: 8 }], explorerTx: 'https://mempool.space/testnet4/tx/{tx}', explorerAddress: 'https://mempool.space/testnet4/address/{address}' },
  { key: 'base', name: 'Base Sepolia', family: 'evm', chainId: 84532, viem: 'baseSepolia', tokens: [ETH, usdc('0x036CbD53842c5426634e7929541eC2318f3dCF7e')], explorerTx: 'https://sepolia.basescan.org/tx/{tx}', explorerAddress: 'https://sepolia.basescan.org/address/{address}' },
  { key: 'solana', name: 'Solana devnet', family: 'sol', tokens: [{ symbol: 'SOL', decimals: 9 }, usdc('4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU')], explorerTx: 'https://solscan.io/tx/{tx}?cluster=devnet', explorerAddress: 'https://solscan.io/account/{address}?cluster=devnet' },
];

export const chainsFor = (network: Network): Chain[] => (network === 'testnet' ? TESTNET : MAINNET);

export const link = (template: string, value: string) => template.replace(/\{(tx|address)\}/, encodeURIComponent(value));
