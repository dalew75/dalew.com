import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';
import { photoDataUrl } from '@/lib/data';

export const alt = "About Dale Wiggins";
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = 'force-dynamic'; // draws the current profile photo

export default function Image() {
  return ogCard({ label: "// about", title: "About Dale Wiggins", subtitle: "25+ years of software, from travel sites to music discovery, now games and AI helpers. Off the keyboard: baseball, volleyball, tennis.", photo: photoDataUrl() });
}
