import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import Analytics from '@/components/Analytics';
import AdminTools from '@/components/AdminTools';
import OldAnchors from '@/components/OldAnchors';
import JsonLd from '@/components/JsonLd';
import { PERSON, SITE } from '@/lib/seo';
import { readResume } from '@/lib/resume';
import './globals.css';

// next/font downloads these at build time and serves them from this site: no font requests to Google at runtime.
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: games, AI helpers and tools`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.name, url: SITE.url }],
  creator: SITE.name,
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = { themeColor: SITE.themeColor, colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${mono.variable}`}>
      <body>
        <JsonLd
          data={[
            PERSON,
            { '@type': 'WebSite', '@id': `${SITE.url}/#website`, url: SITE.url, name: SITE.name, description: SITE.description, inLanguage: 'en-US', publisher: { '@id': PERSON['@id'] } },
          ]}
        />
        <a className="skip" href="#main">Skip to content</a>
        <SiteHeader hasResume={Boolean(readResume())} />
        <main id="main">{children}</main>
        <SiteFooter />
        <OldAnchors />
        <Analytics />
        <AdminTools />
      </body>
    </html>
  );
}
