import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = "Projects by Dale Wiggins";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: "// projects", title: "What I'm building", subtitle: "AI helpers, apps and client work: a private messenger, Queen & King, Squares and more." });
}
