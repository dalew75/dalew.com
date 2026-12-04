import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import ProjectCard from '@/components/ProjectCard';
import { KINDS, type Kind, listProjects } from '@/lib/content';
import { abs, breadcrumbs, pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Projects',
  description: 'Games, apps, AI helpers and client work built by Dale Wiggins: Vastward, Boatie, Squares, Queen & King and more.',
  path: '/projects',
});

export default function ProjectsPage({ searchParams }: { searchParams: { kind?: string } }) {
  const all = listProjects();
  const kind = searchParams.kind && searchParams.kind in KINDS ? (searchParams.kind as Kind) : undefined;
  const shown = kind ? all.filter((p) => p.kind === kind) : all;

  return (
    <div className="wrap page">
      <JsonLd
        data={[
          breadcrumbs([{ name: 'Projects', path: '/projects' }]),
          {
            '@type': 'ItemList',
            itemListElement: all.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/projects/${p.slug}`), name: p.title })),
          },
        ]}
      />
      <div className="page-head">
        <p className="eyebrow">// projects</p>
        <h1>What I&apos;m building</h1>
        <p>Games, apps and helpers, built for me and my friends first, then for anyone who wants them.</p>
      </div>
      <nav className="chips" aria-label="Filter projects">
        <Link href="/projects" aria-current={!kind ? 'true' : undefined}>all ({all.length})</Link>
        {(Object.keys(KINDS) as Kind[]).map((k) => {
          const n = all.filter((p) => p.kind === k).length;
          return n ? (
            <Link key={k} href={`/projects?kind=${k}`} aria-current={kind === k ? 'true' : undefined}>
              {KINDS[k].toLowerCase()} ({n})
            </Link>
          ) : null;
        })}
      </nav>
      <div className="grid">
        {shown.map((p) => <ProjectCard key={p.slug} project={p} />)}
      </div>
    </div>
  );
}
