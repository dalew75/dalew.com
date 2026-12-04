import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = "What Dale Wiggins is doing now";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: "// now", title: "What I'm doing now", subtitle: "What Dale Wiggins is building and playing right now." });
}
