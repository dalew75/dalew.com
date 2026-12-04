import type { MetadataRoute } from 'next';
import { abs } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/oauth/', '/admin/'] },
    sitemap: abs('/sitemap.xml'),
    host: abs('/'),
  };
}
