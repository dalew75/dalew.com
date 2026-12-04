import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';
import { findProject } from '@/lib/projects';

export const alt = 'A project by Dale Wiggins';
export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const dynamic = 'force-dynamic'; // projects are picked in the Admin panel

export default function Image({ params }: { params: { slug: string } }) {
  const p = findProject(params.slug);
  return ogCard({ label: '// projects', title: p?.title || 'Project', subtitle: p?.blurb, state: p?.state });
}
