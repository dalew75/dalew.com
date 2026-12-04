import type { MetadataRoute } from 'next';
import { statSync } from 'node:fs';
import path from 'node:path';
import { listProjects } from '@/lib/content';
import { readResume } from '@/lib/resume';
import { abs } from '@/lib/seo';

// Last change of a content file, so search engines only re-crawl what moved.
function modified(...files: string[]): Date {
  const times = files.map((f) => {
    try {
      return statSync(path.join(process.cwd(), f)).mtime.getTime();
    } catch {
      return 0;
    }
  });
  return new Date(Math.max(...times, Date.parse('2026-12-04')));
}

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: MetadataRoute.Sitemap = [
    { url: abs('/'), lastModified: modified('app/page.tsx', 'content/now.md'), changeFrequency: 'weekly', priority: 1 },
    { url: abs('/projects'), lastModified: modified('content/projects'), changeFrequency: 'weekly', priority: 0.9 },
    { url: abs('/work-with-me'), lastModified: modified('app/work-with-me/page.tsx'), changeFrequency: 'monthly', priority: 0.9 },
    { url: abs('/about'), lastModified: modified('content/about.md'), changeFrequency: 'monthly', priority: 0.7 },
    { url: abs('/now'), lastModified: modified('content/now.md'), changeFrequency: 'weekly', priority: 0.6 },
  ];
  if (readResume()) {
    pages.push({ url: abs('/resume'), lastModified: modified('content/profile.md', 'content/resume.md'), changeFrequency: 'monthly', priority: 0.6 });
  }
  for (const p of listProjects()) {
    pages.push({
      url: abs(`/projects/${p.slug}`),
      lastModified: modified(`content/projects/${p.slug}.md`),
      changeFrequency: 'monthly',
      priority: 0.8,
    });
  }
  return pages;
}
