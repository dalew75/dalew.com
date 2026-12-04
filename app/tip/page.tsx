import JsonLd from '@/components/JsonLd';
import CryptoTip from '@/components/tip/CryptoTip';
import { breadcrumbs, pageMeta } from '@/lib/seo';
import { offeredChains, tipConfig } from '@/lib/tip/config';

export const dynamic = 'force-dynamic'; // which crypto options show depends on the server's tip.json

const DESCRIPTION = 'Like what Dale Wiggins makes? Send a tip: buy me a coffee, PayPal, Venmo or crypto (Bitcoin, Ethereum and L2s, Solana, USDC).';

export const metadata = pageMeta({ title: 'Send a tip', description: DESCRIPTION, path: '/tip' });

const OPTIONS = [
  { name: 'Buy me a coffee', icon: <span aria-hidden="true">☕</span>, href: 'https://www.buymeacoffee.com/dalew', note: 'A quick one-off, by card.', id: 'buymeacoffee' },
  { name: 'PayPal', icon: <img src="/assets/paypal.ico" alt="" width={28} height={28} />, href: 'https://www.paypal.com/paypalme/dalew75', note: 'paypal.me/dalew75', id: 'paypal' },
  { name: 'Venmo', icon: <img src="/assets/venmo.svg" alt="" width={28} height={28} />, href: 'https://venmo.com/u/Dale-Wiggins-1', note: '@Dale-Wiggins-1', id: 'venmo' },
];

export default function TipPage() {
  const cfg = tipConfig();
  const chains = offeredChains(cfg);
  return (
    <div className="wrap page">
      <JsonLd data={[breadcrumbs([{ name: 'Send a tip', path: '/tip' }])]} />
      <div className="page-head">
        <p className="eyebrow">// tip jar</p>
        <h1>Send a tip</h1>
        <p>Like what I make? A tip keeps the coffee flowing and the side projects shipping. Thank you!</p>
      </div>

      <div className="grid tip-grid">
        {OPTIONS.map((o) => (
          <div className="panel" key={o.id}>
            <div className="panel-body">
              <h3>
                <span className="tip-icon">{o.icon}</span>
                <a href={o.href} target="_blank" rel="noopener noreferrer" data-ga="select_content" data-ga-type="tip" data-ga-id={o.id}>
                  {o.name}
                </a>
              </h3>
              <p>{o.note}</p>
            </div>
          </div>
        ))}
        <div className="panel">
          <div className="panel-body">
            <h3>
              <span className="tip-icon" aria-hidden="true">🪙</span>
              <a href="#crypto" data-ga="select_content" data-ga-type="tip" data-ga-id="crypto">
                Crypto
              </a>
            </h3>
            <p>{chains.length ? chains.map((c) => c.name).join(', ') : 'Coming soon.'}</p>
          </div>
        </div>
      </div>

      <section id="crypto" className="tip-crypto-section">
        <div className="section-head">
          <div>
            <h2>Crypto</h2>
            <p>Pick a chain and a token, or connect your wallet and send from it.</p>
          </div>
        </div>
        <CryptoTip network={cfg.network} chains={chains} evm={cfg.evm} solana={cfg.solana} />
      </section>
    </div>
  );
}
