import type { Metadata } from 'next';

// One place for every page's search and share tags (the site-wide SEO standard, see docs/BACKLOG.md).
export const SITE = {
  url: 'https://dalew.com',
  name: 'Dale Wiggins',
  tagline: "Tell me the problem. I'll build the thing that fixes it.",
  description:
    'Dale Wiggins builds games, AI assistants and practical tools near Boston. 25+ years of software, now building for himself and for anyone who wants to work smarter.',
  twitter: '@dalew',
  themeColor: '#0a0d12',
};

export const SOCIALS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/dalewiggins/', icon: '/assets/linkedin.png' },
  { label: 'X', href: 'https://x.com/dalew', icon: '/assets/twitter.ico' },
  { label: 'Instagram', href: 'https://www.instagram.com/dalew75/', icon: '/assets/instagram.png' },
  { label: 'GitHub', href: 'https://github.com/dalew75', icon: '/assets/github.ico' },
  { label: 'Substack', href: 'https://dalew75.substack.com/', icon: '/assets/substack.ico' },
  { label: 'Facebook', href: 'https://www.facebook.com/dalewig', icon: '/assets/facebook.png' },
];

type PageMeta = {
  title?: string; // omitted on the home page
  description: string;
  path: string; // "/projects"
  type?: 'website' | 'profile' | 'article';
  noindex?: boolean;
};

// The share card comes from the route's opengraph-image.tsx, which Next links in automatically.
export function pageMeta({ title, description, path, type = 'website', noindex }: PageMeta): Metadata {
  const fullTitle = title ? `${title} · ${SITE.name}` : `${SITE.name}: games, AI helpers and tools`;
  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    robots: noindex
      ? { index: false, follow: false }
      : { index: true, follow: true, 'max-image-preview': 'large' as const },
    openGraph: {
      type,
      siteName: SITE.name,
      locale: 'en_US',
      title: fullTitle,
      description,
      url: path,
    },
    twitter: { card: 'summary_large_image', creator: SITE.twitter, site: SITE.twitter, title: fullTitle, description },
  };
}

export function abs(path: string): string {
  return new URL(path, SITE.url).toString();
}

export const PERSON = {
  '@type': 'Person',
  '@id': `${SITE.url}/#person`,
  name: 'Dale Wiggins',
  url: SITE.url,
  jobTitle: 'Software builder: games, AI assistants and tools',
  description: SITE.description,
  address: { '@type': 'PostalAddress', addressLocality: 'Boston area', addressRegion: 'MA', addressCountry: 'US' },
  alumniOf: { '@type': 'CollegeOrUniversity', name: 'University of Massachusetts Dartmouth' },
  knowsAbout: ['AI agents', 'LLM tool calling', 'Node.js', 'TypeScript', 'React', 'Next.js', 'NATS', 'Game development', 'Automation'],
  sameAs: SOCIALS.map((s) => s.href),
};

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...items].map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: abs(item.path),
    })),
  };
}
