import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';
import { photoDataUrl } from '@/lib/data';

export const alt = "Dale Wiggins: AI helpers, apps and tools";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = 'force-dynamic'; // draws the current profile photo

export default function Image() {
  return ogCard({ label: "// home", title: "Dale Wiggins", subtitle: "AI assistants, apps and practical tools. 25+ years building software near Boston.", photo: photoDataUrl() });
}
