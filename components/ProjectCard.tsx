import Link from 'next/link';
import StatusPill from '@/components/StatusPill';
import { KINDS, type Project } from '@/lib/content';

export default function ProjectCard({ project: p }: { project: Project }) {
  return (
    <article className="panel">
      <div className="panel-top">
        <span>{KINDS[p.kind].toLowerCase()}/{p.slug}</span>
        <StatusPill state={p.state} />
      </div>
      <div className="panel-body">
        <h3>
          <span className="icon" aria-hidden="true">{p.icon}</span>
          <Link href={`/projects/${p.slug}`}>{p.title}</Link>
        </h3>
        <p>{p.blurb}</p>
        {p.link && (
          <a className="ext" href={p.link} target="_blank" rel="noopener noreferrer">
            {p.linkLabel || 'Take a look'} ↗
          </a>
        )}
        {p.tags.length > 0 && (
          <div className="tags">
            {p.tags.map((t) => <span key={t} className="tag">{t}</span>)}
          </div>
        )}
      </div>
    </article>
  );
}
