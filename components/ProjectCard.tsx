import Link from 'next/link';
import StatusPill from '@/components/StatusPill';
import { KINDS, type Project } from '@/lib/content';

export default function ProjectCard({ project: p }: { project: Project }) {
  return (
    <article className="panel">
      <Link href={`/projects/${p.slug}`} className={p.thumb ? 'thumb' : 'thumb ph'} tabIndex={-1} aria-hidden="true">
        {p.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.thumb} alt="" width={640} height={400} loading="lazy" />
        ) : (
          <>
            <span className="ph-icon">{p.icon}</span>
            <span className="ph-label">{p.link ? 'live site' : p.status || 'private build'}</span>
          </>
        )}
      </Link>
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
            {p.linkLabel || 'Open the live site'} ↗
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
