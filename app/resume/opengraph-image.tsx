import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = "Resume of Dale Wiggins";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: "// resume", title: "Dale Wiggins \u00b7 Resume", subtitle: "Senior full stack engineer and software architect, 25+ years, now building AI agents, automation and real-time systems." });
}
