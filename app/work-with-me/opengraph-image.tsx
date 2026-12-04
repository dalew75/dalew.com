import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = "Work with Dale Wiggins";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: "// work with me", title: "Work with me", subtitle: "Practical tools, automations and AI assistants for small businesses and busy people." });
}
