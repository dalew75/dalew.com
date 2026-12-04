'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import SocialIcon from '@/components/SocialIcon';
import { SOCIALS } from '@/lib/seo';

const TABS = [
  { href: '/projects', label: 'Projects' },
  { href: '/about', label: 'About' },
  { href: '/now', label: 'Now' },
  { href: '/resume', label: 'Resume' },
  { href: '/work-with-me', label: 'Work with me', cta: true },
];

export default function SiteHeader({ hasResume }: { hasResume: boolean }) {
  const path = usePathname();
  const current = (href: string) => path === href || path.startsWith(`${href}/`);

  // On phones the tab row scrolls sideways: bring this page's tab into view.
  useEffect(() => {
    document.querySelector('.tabs [aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [path]);

  return (
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="brand" aria-current={path === '/' ? 'page' : undefined}>
          <span className="dot" aria-hidden="true" />
          Dale Wiggins <span className="slash">// builder</span>
        </Link>
        <nav className="head-socials" aria-label="Social profiles">
          {SOCIALS.map((s) => (
            <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer me" aria-label={s.label} title={s.label} data-ga="select_content" data-ga-type="social" data-ga-id={s.label}>
              <SocialIcon name={s.label} />
            </a>
          ))}
        </nav>
        <nav className="tabs" aria-label="Pages">
          {TABS.filter((t) => hasResume || t.href !== '/resume').map((t) => (
            <Link key={t.href} href={t.href} className={t.cta ? 'cta' : undefined} aria-current={current(t.href) ? 'page' : undefined}>
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
