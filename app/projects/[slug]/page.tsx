import Link from 'next/link';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import StatusPill from '@/components/StatusPill';
import { KINDS } from '@/lib/content';
import { findProject } from '@/lib/projects';
import { renderMarkdown } from '@/lib/markdown';
import { PERSON, abs, breadcrumbs, pageMeta } from '@/lib/seo';

type Props = { params: { slug: string } };

export const dynamic = 'force-dynamic'; // the owner picks projects in the Admin panel

const find = (slug: string) => findProject(slug);

export function generateMetadata({ params }: Props) {
  const p = find(params.slug);
  if (!p) return {};
  return pageMeta({ title: p.title, description: p.blurb, path: `/projects/${p.slug}`, type: 'article' });
}

export default function ProjectPage({ params }: Props) {
  const p = find(params.slug);
  if (!p) notFound();
  const isSoftware = p.kind !== 'client';

  return (
    <div className="wrap page">
      <JsonLd
        data={[
          breadcrumbs([{ name: 'Projects', path: '/projects' }, { name: p.title, path: `/projects/${p.slug}` }]),
          {
            '@type': isSoftware ? 'SoftwareApplication' : 'CreativeWork',
            name: p.title,
            description: p.blurb,
            url: abs(`/projects/${p.slug}`),
            ...(isSoftware ? { applicationCategory: p.kind === 'games' ? 'GameApplication' : 'WebApplication', operatingSystem: 'Web browser' } : {}),
            ...(p.link ? { sameAs: p.link } : {}),
            keywords: p.tags.join(', '),
            author: { '@id': PERSON['@id'] },
            creator: { '@id': PERSON['@id'] },
          },
        ]}
      />
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">~</Link> / <Link href="/projects">projects</Link> / {p.slug}
      </nav>
      <div className="page-head">
        <h1><span aria-hidden="true">{p.icon}</span> {p.title}</h1>
        <p>{p.blurb}</p>
      </div>
      <div className="meta-row">
        <StatusPill state={p.state} />
        <span>{KINDS[p.kind].toLowerCase()}</span>
        {p.status && <span>· {p.status}</span>}
        {p.tags.map((t) => <span key={t} className="tag">{t}</span>)}
      </div>
      {p.thumb && (
        <a className="shot" href={p.link || undefined} target={p.link ? '_blank' : undefined} rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.thumb} alt={`Screenshot of ${p.title}`} width={640} height={400} />
        </a>
      )}
      {p.link && (
        <p><a className="btn btn-primary" href={p.link} target="_blank" rel="noopener noreferrer">{p.linkLabel || 'Open the live site'} ↗</a></p>
      )}
      {p.generated ? (
        <dl className="facts">
          {p.area && (<><dt>Area</dt><dd>{p.area}</dd></>)}
          {p.status && (<><dt>Stage</dt><dd>{p.status}</dd></>)}
          {p.updated && (<><dt>Last update</dt><dd>{p.updated}</dd></>)}
          <dt>Built by</dt><dd>Dale, with an AI pair</dd>
        </dl>
      ) : (
        <article className="prose">{renderMarkdown(p.body)}</article>
      )}
      {!p.generated && p.updated && <p className="fine">Last update: {p.updated}</p>}
      <p className="actions">
        <Link href="/projects" className="btn">← All projects</Link>
        <Link href="/work-with-me" className="btn btn-primary">Want something like this? →</Link>
      </p>
    </div>
  );
}
