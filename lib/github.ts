import { unstable_cache } from 'next/cache';

// GitHub contribution calendar for the home page, read from GitHub's public profile page (no token needed).
// Cached 30 minutes; a failed fetch is not cached, and the last good result is kept in memory as a fallback.

export const GITHUB_USER = 'dalew75';
export const WEEKS = 10; // about two months

export type Day = { date: string; level: number; count: number; capped: boolean; label: string };

export function parseCalendar(html: string): Day[] {
  const labels = new Map<string, string>();
  for (const m of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)</g)) labels.set(m[1], m[2].trim());
  const days: Day[] = [];
  for (const m of html.matchAll(/<td\b[^>]*ContributionCalendar-day[^>]*>/g)) {
    const td = m[0];
    const date = td.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    const level = Number(td.match(/data-level="(\d)"/)?.[1] ?? NaN);
    const id = td.match(/\bid="([^"]+)"/)?.[1];
    if (!date || !Number.isFinite(level)) continue;
    const label = (id && labels.get(id)) || '';
    const n = label.match(/^([\d,]+)(\+)?\s+contribution/);
    days.push({
      date,
      level: Math.min(4, Math.max(0, level)),
      count: n ? Number(n[1].replace(/,/g, '')) : 0,
      capped: !!n?.[2],
      label: label.replace(/\.$/, ''),
    });
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

const fetchCalendar = unstable_cache(
  async (): Promise<Day[]> => {
    const res = await fetch(`https://github.com/users/${GITHUB_USER}/contributions`, {
      headers: { 'User-Agent': 'dalew.com', Accept: 'text/html' },
      signal: AbortSignal.timeout(4000),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`github contributions: HTTP ${res.status}`);
    const days = parseCalendar(await res.text());
    if (days.length < 7) throw new Error('github contributions: calendar not found');
    return days;
  },
  ['github-contributions', GITHUB_USER],
  { revalidate: 1800 },
);

let lastGood: Day[] | null = null;

/** The last WEEKS calendar weeks (Sunday-first, newest week partial), or null when GitHub can't be read. */
export async function recentContributions(): Promise<Day[][] | null> {
  let days: Day[];
  try {
    days = await fetchCalendar();
    lastGood = days;
  } catch (e) {
    console.warn(String(e));
    if (!lastGood) return null;
    days = lastGood;
  }
  // GitHub's calendar starts on a Sunday, so it splits into whole weeks; keep the newest ones.
  const weeks: Day[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return weeks.slice(-WEEKS);
}
