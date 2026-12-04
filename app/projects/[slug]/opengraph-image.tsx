import { listProjects } from '@/lib/content';
import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = 'A project by Dale Wiggins';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export function generateStaticParams() {
  return listProjects().map((p) => ({ slug: p.slug }));
}

export default function Image({ params }: { params: { slug: string } }) {
  const p = listProjects().find((x) => x.slug === params.slug);
  return ogCard({ label: '// projects', title: p?.title || 'Project', subtitle: p?.blurb, state: p?.state });
}
