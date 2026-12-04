import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = "Dale Wiggins: games, AI helpers and tools";
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: "// home", title: "Tell me the problem. I'll build the thing that fixes it.", subtitle: "Games, AI assistants and practical tools from Dale Wiggins, 25+ years building software near Boston." });
}
