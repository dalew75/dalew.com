import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = "Projects by Dale Wiggins";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: "// projects", title: "What I'm building", subtitle: "Games, apps, AI helpers and client work: Vastward, Boatie, Squares, Queen & King and more." });
}
