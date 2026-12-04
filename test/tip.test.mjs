// /tip: public tip addresses, Bitcoin address derivation from a public key only, address handout, amounts and links.
// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HDKey } from '@scure/bip32';
import { mnemonicToSeedSync } from '@scure/bip39';
import { parseAccountKey, pickIndex, receiveAddress } from '../lib/tip/btc.ts';
import { evmAddress, solanaAddress } from '../lib/tip/validate.ts';
import { formatUnits, parseAmount, paymentUri } from '../lib/tip/uri.ts';

// The public BIP84 test wallet (https://github.com/bitcoin/bips/blob/master/bip-0084.mediawiki). Test only.
const MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const ZPUB = 'zpub6rFR7y4Q2AijBEqTUquhVz398htDFrtymD9xYYfG1m4wAcvPhXNfE3EfH1r1ADqtfSdVCToUG868RvUUkgDKf31mGDtKsAYz2oz2AGutZYs';
const ZPRV_VERSIONS = { public: 0x04b24746, private: 0x04b2430c };

test('addresses.json holds only valid public addresses (or nothing)', () => {
  const a = JSON.parse(readFileSync('lib/tip/addresses.json', 'utf8'));
  assert.deepEqual(Object.keys(a).filter((k) => !k.startsWith('_')).sort(), ['evm', 'solana']);
  if (a.evm) assert.equal(evmAddress(a.evm), a.evm, 'evm must be a checksummed address');
  if (a.solana) assert.equal(solanaAddress(a.solana), a.solana, 'solana must be a wallet address');
  assert.doesNotMatch(JSON.stringify([a.evm, a.solana]), /(\b[a-z]+\b\s+){11,}|prv|private|secret/i, 'no seed or private key, ever');
});

test('BIP84 vector: the public key alone gives the spec addresses', () => {
  const acct = parseAccountKey(ZPUB);
  assert.ok(acct && !acct.testnet);
  assert.equal(receiveAddress(acct, 0), 'bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu');
  assert.equal(receiveAddress(acct, 1), 'bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g');
});

test('public derivation matches derivation from the seed (what the owner can spend)', () => {
  const root = HDKey.fromMasterSeed(mnemonicToSeedSync(MNEMONIC), ZPRV_VERSIONS);
  const account = root.derive("m/84'/0'/0'");
  assert.equal(account.publicExtendedKey, ZPUB);
  const acct = parseAccountKey(ZPUB);
  for (const i of [0, 7, 1234]) {
    const fromSeed = account.deriveChild(0).deriveChild(i);
    const pub = HDKey.fromExtendedKey(account.publicExtendedKey, ZPRV_VERSIONS).deriveChild(0).deriveChild(i);
    assert.deepEqual(pub.publicKey, fromSeed.publicKey);
    assert.ok(receiveAddress(acct, i).startsWith('bc1q'));
  }
});

test('a testnet key gives testnet addresses; private keys and junk are refused', () => {
  const root = HDKey.fromMasterSeed(mnemonicToSeedSync(MNEMONIC), { public: 0x045f1cf6, private: 0x045f18bc });
  const vpub = root.derive("m/84'/1'/0'").publicExtendedKey;
  const t = parseAccountKey(vpub);
  assert.ok(t?.testnet);
  assert.match(receiveAddress(t, 0), /^tb1q/);
  const zprv = HDKey.fromMasterSeed(mnemonicToSeedSync(MNEMONIC), ZPRV_VERSIONS).derive("m/84'/0'/0'").privateExtendedKey;
  assert.equal(parseAccountKey(zprv), null);
  assert.equal(parseAccountKey(''), null);
  assert.equal(parseAccountKey('zpub-nope'), null);
  // The root (depth 0) is not an account key.
  assert.equal(parseAccountKey(HDKey.fromMasterSeed(mnemonicToSeedSync(MNEMONIC), ZPRV_VERSIONS).publicExtendedKey), null);
});

const memStore = (init = null) => {
  let c = init;
  return { read: () => c, write: (v) => (c = v), get: () => c };
};

test('handout: new index per visitor, cookie keeps it, budgets reuse old ones', () => {
  const s = memStore();
  const base = { store: s, fingerprint: 'f1', cookieIndex: null, overBudget: false, lastForVisitor: null };
  assert.deepEqual(pickIndex(base), { index: 0, fresh: true });
  assert.deepEqual(pickIndex(base), { index: 1, fresh: true });
  assert.equal(s.get().next, 2);
  assert.deepEqual(pickIndex({ ...base, cookieIndex: 0 }), { index: 0, fresh: false }, 'returning visitor');
  assert.deepEqual(pickIndex({ ...base, cookieIndex: 99 }), { index: 2, fresh: true }, 'forged cookie past the counter is ignored');
  assert.deepEqual(pickIndex({ ...base, overBudget: true, lastForVisitor: 1 }), { index: 1, fresh: false });
  const r = pickIndex({ ...base, overBudget: true, random: () => 0.999 });
  assert.equal(r.fresh, false);
  assert.ok(r.index < 3);
  assert.equal(s.get().next, 3, 'over budget never moves the counter');
});

test('handout: a new account key starts again at 0', () => {
  const s = memStore({ fingerprint: 'old', next: 50 });
  assert.deepEqual(pickIndex({ store: s, fingerprint: 'new', cookieIndex: 10, overBudget: false, lastForVisitor: null }), { index: 0, fresh: true });
});

test('amounts: plain decimals only', () => {
  assert.equal(parseAmount('5', 6), 5000000n);
  assert.equal(parseAmount('0.05', 6), 50000n);
  assert.equal(parseAmount('.5', 9), 500000000n);
  assert.equal(parseAmount('1.', 18), 10n ** 18n);
  for (const bad of ['', '0', '0.0', '-1', '1e3', '1,5', 'abc', '0.0000001', '1.2.3']) assert.equal(parseAmount(bad, 6), null, bad);
  assert.equal(formatUnits(50000n, 6), '0.05');
  assert.equal(formatUnits(5000000n, 6), '5');
  assert.equal(formatUnits(1n, 8), '0.00000001');
});

test('payment links', () => {
  const evm = '0x52908400098527886E0F7030069857D2E4169EE7';
  assert.equal(paymentUri({ family: 'btc', address: 'bc1qx', decimals: 8 }), 'bitcoin:bc1qx');
  assert.equal(paymentUri({ family: 'btc', address: 'bc1qx', decimals: 8, units: 150000n }), 'bitcoin:bc1qx?amount=0.0015');
  assert.equal(paymentUri({ family: 'evm', address: evm, chainId: 8453, decimals: 18 }), evm, 'no amount: bare address');
  assert.equal(paymentUri({ family: 'evm', address: evm, chainId: 8453, decimals: 18, units: 10n ** 15n }), `ethereum:${evm}@8453?value=1000000000000000`);
  assert.equal(
    paymentUri({ family: 'evm', address: evm, chainId: 1, token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, units: 5000000n }),
    `ethereum:0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48@1/transfer?address=${evm}&uint256=5000000`,
  );
  const sol = paymentUri({ family: 'sol', address: 'So1', token: 'EPjF', decimals: 6, units: 2500000n });
  assert.equal(sol, 'solana:So1?amount=2.5&spl-token=EPjF&label=Dale%20Wiggins&message=Thanks%20for%20the%20tip%21');
});

test('address checks catch typos', () => {
  assert.equal(evmAddress('0x52908400098527886e0f7030069857d2e4169ee7'), '0x52908400098527886E0F7030069857D2E4169EE7');
  assert.equal(evmAddress('0x52908400098527886E0F7030069857D2E4169Ee7'), null, 'bad checksum');
  assert.equal(evmAddress('0x123'), null);
  assert.equal(solanaAddress('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'), 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');
  assert.equal(solanaAddress('not-base58-0OIl'), null);
});

test('only zpub/vpub accepted (an xpub could be a legacy account)', () => {
  const root = HDKey.fromMasterSeed(mnemonicToSeedSync(MNEMONIC));
  assert.equal(parseAccountKey(root.derive("m/84'/0'/0'").publicExtendedKey), null, 'xpub refused');
});

test('Solana tip instructions: exact bytes and account order', async () => {
  const { PublicKey, SystemProgram } = await import('@solana/web3.js');
  const { tipInstructions } = await import('../components/tip/solWallet.ts');
  const from = new PublicKey('HAgk14JpMQLgt6rVgv7cBQFJWFto5Dqxi472uT3DKpqk');
  const to = new PublicKey('GHhv7UURio5pJqv7eE5zB4qHvXutE2HPatajkMb83JBS');
  const usdc = { symbol: 'USDC', decimals: 6, address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' };

  const [sol] = tipInstructions(from, to, { symbol: 'SOL', decimals: 9 }, 1500000000n);
  assert.equal(sol.programId.toBase58(), SystemProgram.programId.toBase58());
  assert.deepEqual([...sol.data], [2, 0, 0, 0, 0x00, 0x2f, 0x68, 0x59, 0, 0, 0, 0], 'System transfer, 1.5 SOL in lamports LE');

  const [create, transfer] = tipInstructions(from, to, usdc, 5000000n);
  const token = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
  const ataProg = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
  const mint = new PublicKey(usdc.address);
  const ata = (o) => PublicKey.findProgramAddressSync([o.toBuffer(), new PublicKey(token).toBuffer(), mint.toBuffer()], ataProg)[0].toBase58();
  assert.equal(create.programId.toBase58(), ataProg.toBase58());
  assert.deepEqual([...create.data], [1], 'CreateIdempotent');
  assert.deepEqual(create.keys.map((k) => [k.pubkey.toBase58(), k.isSigner, k.isWritable]), [
    [from.toBase58(), true, true],
    [ata(to), false, true],
    [to.toBase58(), false, false],
    [usdc.address, false, false],
    [SystemProgram.programId.toBase58(), false, false],
    [token, false, false],
  ]);
  assert.equal(transfer.programId.toBase58(), token);
  assert.deepEqual([...transfer.data], [12, 0x40, 0x4b, 0x4c, 0, 0, 0, 0, 0, 6], 'TransferChecked 5 USDC, 6 decimals');
  assert.deepEqual(transfer.keys.map((k) => [k.pubkey.toBase58(), k.isSigner, k.isWritable]), [
    [ata(from), false, true],
    [usdc.address, false, false],
    [ata(to), false, true],
    [from.toBase58(), true, false],
  ]);
});
