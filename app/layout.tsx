import type { Metadata } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import './globals.css';

// next/font downloads these at build time and serves them from this site: no font requests to Google at runtime.
const display = Fraunces({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL('https://dalew.com'),
  title: { default: 'Dale Wiggins: games, AI helpers and tools', template: '%s · Dale Wiggins' },
  description:
    'I make games, AI assistants and the small systems that run my day. Tell me the problem and I will build the thing that fixes it.',
  icons: { icon: '/assets/tree.png' },
  openGraph: {
    type: 'website',
    siteName: 'Dale Wiggins',
    url: 'https://dalew.com',
  },
  twitter: { card: 'summary_large_image', creator: '@dalew' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
