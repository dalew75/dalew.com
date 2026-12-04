// Markdown to plain terminal text, for the SSH app's /api/terminal (links get full URLs).
import { SITE } from './seo';

const abs = (href: string) => (href.startsWith('/') ? SITE.url + href : href);

/** Markdown to terminal text: `## Heading` → `# Heading`, **bold** and _em_ dropped, [text](url) → text (full url). */
export function toText(md: string): string {
  return md
    .replace(/^#{1,6}\s+(.*)$/gm, '# $1')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t: string, u: string) => (abs(u) === t ? t : `${t} (${abs(u)})`))
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1$2')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
