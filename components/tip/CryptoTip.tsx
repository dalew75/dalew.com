'use client';

// Crypto tips, two ways in: pick a chain and a token (address, QR code, wallet link), or connect a browser wallet
// and send from it. Wallet libraries load only when a wallet is connected; the QR code is drawn in the browser.
import { useEffect, useMemo, useState } from 'react';
import { link, type Chain } from '@/lib/tip/chains';
import { parseAmount, paymentUri } from '@/lib/tip/uri';
import { findWallets, short, type WalletOption } from './detect';

type Props = { network: 'mainnet' | 'testnet'; chains: Chain[]; evm: string | null; solana: string | null };
type Connected = { option: WalletOption; account: string };
type SendState = { kind: 'idle' } | { kind: 'busy'; text: string } | { kind: 'done'; tx: string } | { kind: 'error'; text: string };

export default function CryptoTip({ network, chains, evm, solana }: Props) {
  const [mode, setMode] = useState<'pick' | 'wallet'>('pick');
  const [chainKey, setChainKey] = useState(chains[0]?.key || '');
  const [symbol, setSymbol] = useState(chains[0]?.tokens[0].symbol || '');
  const [amount, setAmount] = useState('');
  const [btc, setBtc] = useState<{ address?: string; error?: string } | null>(null);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const [wallets, setWallets] = useState<WalletOption[] | null>(null);
  const [connected, setConnected] = useState<Connected | null>(null);
  const [send, setSend] = useState<SendState>({ kind: 'idle' });

  // Connected to a wallet: only its family's chains can be picked.
  const choices = useMemo(() => (connected ? chains.filter((c) => c.family === connected.option.family) : chains), [chains, connected]);
  const chain = choices.find((c) => c.key === chainKey) || choices[0];
  const token = chain?.tokens.find((t) => t.symbol === symbol) || chain?.tokens[0];
  const address = !chain ? null : chain.family === 'btc' ? btc?.address || null : chain.family === 'evm' ? evm : solana;
  const units = amount.trim() && token ? parseAmount(amount, token.decimals) : null;
  const amountBad = !!amount.trim() && units === null;
  const uri = chain && token && address ? paymentUri({ family: chain.family, address, chainId: chain.chainId, token: token.address, decimals: token.decimals, units }) : '';

  // A Bitcoin address is made only when the visitor asks for one (a click), never on page load: crawlers that run
  // scripts would otherwise use up addresses. The server keeps a visitor's address for a day.
  const getBtcAddress = () => {
    setBtc({});
    fetch('/api/tip/btc', { method: 'POST' })
      .then(async (r) => {
        const b = await r.json();
        setBtc(r.ok && typeof b.address === 'string' ? { address: b.address } : { error: b.error || 'Could not get an address.' });
      })
      .catch(() => setBtc({ error: 'Could not get an address. Please try again.' }));
  };

  // Changing token clears the amount, so "50" typed for USDC can't silently become 50 ETH.
  useEffect(() => setAmount(''), [token?.symbol]);

  useEffect(() => {
    let live = true;
    if (!uri) return setQr('');
    import('qrcode').then((QR) =>
      QR.toDataURL(uri, { margin: 1, width: 232, errorCorrectionLevel: 'M', color: { dark: '#0a0d12', light: '#ffffff' } }).then((d) => live && setQr(d)),
    );
    return () => {
      live = false;
    };
  }, [uri]);

  if (!chains.length) return <p className="fine">Crypto tips are coming soon.</p>;

  const pickChain = (c: Chain) => {
    setChainKey(c.key);
    if (!c.tokens.some((t) => t.symbol === symbol)) setSymbol(c.tokens[0].symbol);
    setSend({ kind: 'idle' });
  };

  const copy = async () => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* the address is selectable as text */
    }
  };

  const openWallets = async () => {
    setMode('wallet');
    if (!wallets) setWallets(await findWallets());
  };

  const connect = async (option: WalletOption) => {
    setSend({ kind: 'busy', text: `Connecting to ${option.name}…` });
    try {
      let account: string;
      if (option.family === 'evm') {
        const { connectEvm } = await import('./evmWallet');
        const r = await connectEvm(option.provider);
        account = r.account;
        // Start on the chain the wallet is already on, when it's one we take.
        const same = chains.find((c) => c.chainId === r.chainId);
        const first = same || chains.find((c) => c.family === 'evm');
        if (first) pickChain(first);
      } else {
        const { connectSol } = await import('./solWallet');
        account = (await connectSol(option.provider)).account;
        const sol = chains.find((c) => c.family === 'sol');
        if (sol) pickChain(sol);
      }
      setConnected({ option, account });
      setSend({ kind: 'idle' });
    } catch (e) {
      setSend({ kind: 'error', text: /reject|denied|cancel/i.test(String((e as Error)?.message)) ? 'Connection cancelled.' : 'Could not connect to that wallet.' });
    }
  };

  const disconnect = () => {
    if (connected?.option.family === 'sol') connected.option.provider.disconnect?.().catch(() => {});
    setConnected(null);
    setSend({ kind: 'idle' });
  };

  const doSend = async () => {
    if (!connected || !chain || !token || !address || !units) return;
    setSend({ kind: 'busy', text: 'Confirm it in your wallet…' });
    try {
      let tx: string;
      if (connected.option.family === 'evm') {
        const { sendEvm } = await import('./evmWallet');
        tx = await sendEvm({ provider: connected.option.provider, account: connected.account, chain, token, to: address, units });
      } else {
        const { sendSol } = await import('./solWallet');
        tx = await sendSol({ provider: connected.option.provider, account: connected.account, token, to: address, units });
      }
      setSend({ kind: 'done', tx });
    } catch (e) {
      const m = connected.option.family === 'evm' ? (await import('./evmWallet')).evmError(e) : (await import('./solWallet')).solError(e);
      setSend({ kind: 'error', text: m });
    }
  };

  return (
    <div className="cf tip-crypto">
      {network === 'testnet' && <p className="tip-testnet mono">TESTNET: test coins only, nothing here is real money.</p>}

      <div className="cf-tabs" role="tablist" aria-label="How to send">
        <button type="button" role="tab" aria-selected={mode === 'pick'} onClick={() => setMode('pick')}>
          Pick chain &amp; token
        </button>
        <button type="button" role="tab" aria-selected={mode === 'wallet'} onClick={openWallets}>
          Connect a wallet
        </button>
      </div>

      {mode === 'wallet' && (
        <div className="tip-wallets">
          {connected ? (
            <p className="tip-connected">
              <span>
                Connected: <b>{connected.option.name}</b> <span className="mono">{short(connected.account)}</span>
              </span>
              <button type="button" className="admin-link" onClick={disconnect}>
                Disconnect
              </button>
            </p>
          ) : wallets === null ? (
            <p className="fine">Looking for wallets in this browser…</p>
          ) : (
            <>
              {wallets.filter((w) => chains.some((c) => c.family === w.family)).length === 0 ? (
                <p className="fine">
                  No browser wallet found here. On a phone, use <b>Pick chain &amp; token</b> and scan the QR code or open the
                  wallet link.
                </p>
              ) : (
                <div className="tip-wallet-list">
                  {wallets
                    .filter((w) => chains.some((c) => c.family === w.family))
                    .map((w) => (
                      <button key={w.id} type="button" className="btn" onClick={() => connect(w)} disabled={send.kind === 'busy'}>
                        {w.icon && <img src={w.icon} alt="" width={20} height={20} />}
                        {w.name}
                      </button>
                    ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {(mode === 'pick' || connected) && (
        <div className="cf-guided">
          <fieldset className="cf-chips cf-small">
            <legend>Chain</legend>
            {choices.map((c) => (
              <label key={c.key} className={c.key === chain?.key ? 'on' : undefined}>
                <input type="radio" name="tip-chain" checked={c.key === chain?.key} onChange={() => pickChain(c)} />
                {c.name}
              </label>
            ))}
          </fieldset>

          {chain && chain.tokens.length > 1 && (
            <fieldset className="cf-chips cf-small">
              <legend>Token</legend>
              {chain.tokens.map((t) => (
                <label key={t.symbol} className={t.symbol === token?.symbol ? 'on' : undefined}>
                  <input type="radio" name="tip-token" checked={t.symbol === token?.symbol} onChange={() => setSymbol(t.symbol)} />
                  {t.symbol}
                </label>
              ))}
            </fieldset>
          )}

          <label className="cf-field tip-amount">
            <span>
              Amount in {token?.symbol}
              {connected ? '' : ' (optional)'}
            </span>
            <input inputMode="decimal" autoComplete="off" placeholder={token?.symbol === 'USDC' ? '5' : '0.001'} value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={amountBad} />
          </label>
          {amountBad && <p className="cf-err">Enter a plain number, like 5 or 0.25 (at most {token?.decimals} decimals).</p>}

          {connected ? (
            <div className="tip-send">
              <button type="button" className="btn btn-primary" onClick={doSend} disabled={!units || !address || send.kind === 'busy'}>
                Send {units ? `${amount.trim()} ${token?.symbol}` : token?.symbol} on {chain?.name}
              </button>
              {address && (
                <p className="cf-note">
                  To <span className="mono">{short(address)}</span>, my tip wallet.
                </p>
              )}
            </div>
          ) : chain?.family === 'btc' && !address ? (
            btc === null || btc.error ? (
              <div className="tip-actions">
                <button type="button" className="btn btn-primary" onClick={getBtcAddress}>
                  Show my Bitcoin address
                </button>
                {btc?.error && <p className="cf-err">{btc.error}</p>}
              </div>
            ) : (
              <p className="fine">Making a Bitcoin address for you…</p>
            )
          ) : network === 'testnet' && chain?.family === 'sol' && address ? (
            // Phone wallets open Solana Pay links on mainnet: on the testnet preview, show the address only.
            <div className="tip-addr">
              <code className="mono">{address}</code>
              <p className="tip-warn">Testnet: switch your wallet to devnet and send to this address by hand.</p>
            </div>
          ) : (
            address && (
              <div className="tip-pay">
                {qr ? <img className="tip-qr" src={qr} alt={`QR code for ${uri}`} width={232} height={232} /> : <div className="tip-qr" aria-hidden="true" />}
                <div className="tip-addr">
                  <span className="fine">
                    {chain?.name} address{chain?.family === 'btc' ? ', made just for you' : ''}
                  </span>
                  <code className="mono">{address}</code>
                  <div className="tip-actions">
                    <button type="button" className="btn" onClick={copy}>
                      {copied ? 'Copied ✓' : 'Copy address'}
                    </button>
                    {uri.includes(':') && (
                      <a className="btn" href={uri}>
                        Open in wallet app
                      </a>
                    )}
                  </div>
                  <p className="tip-warn">
                    Send only <b>{token?.symbol}</b> on <b>{chain?.name}</b> to this address. Other tokens or networks can be lost
                    for good.
                  </p>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {send.kind === 'busy' && <p className="cf-note">{send.text}</p>}
      {send.kind === 'error' && <p className="cf-err">{send.text}</p>}
      {send.kind === 'done' && chain && (
        <p className="tip-thanks">
          Thank you! 🙏 Sent.{' '}
          <a href={link(chain.explorerTx, send.tx)} target="_blank" rel="noopener noreferrer">
            See the transaction
          </a>
        </p>
      )}
    </div>
  );
}
