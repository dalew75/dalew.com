// Per-visitor (nginx's X-Real-IP) and site-wide hourly budgets for the tip endpoints. Memory only, like the contact
// form's (lib/contact.ts), but its own counters so tips never eat the form's budget. Server-only.
export function hourlyLimiter(max: number, siteMax: number, windowMs = 3600000) {
  const hits = new Map<string, number[]>();
  let site: number[] = [];
  return function limited(ip: string, now = Date.now()): boolean {
    site = site.filter((t) => now - t < windowMs);
    const recent = (hits.get(ip) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max || site.length >= siteMax) {
      hits.set(ip, recent);
      return true;
    }
    recent.push(now);
    site.push(now);
    hits.delete(ip);
    hits.set(ip, recent); // re-insert: Map order = least recently seen first
    for (const key of hits.keys()) {
      if (hits.size <= 5000) break;
      hits.delete(key);
    }
    return false;
  };
}

/** The visitor's IP as nginx reports it; null in production without nginx (then limits can't work: fail closed). */
export function visitorIp(req: Request): string | null {
  return req.headers.get('x-real-ip') || (process.env.NODE_ENV === 'production' && process.env.DALEW_LOCAL !== '1' ? null : 'local');
}
