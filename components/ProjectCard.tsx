import type { Project } from '@/lib/content';

export default function ProjectCard({ project: p }: { project: Project }) {
  return (
    <article className="card">
      <div className="icon" aria-hidden="true">{p.icon}</div>
      <h3>{p.title}</h3>
      {p.status && <div className="status">{p.status}</div>}
      <p>{p.blurb}</p>
      {p.link && (
        <a className="more" href={p.link} target="_blank" rel="noopener noreferrer">
          {p.linkLabel || 'Take a look'} →
        </a>
      )}
      {p.tags.length > 0 && (
        <div className="tags">
          {p.tags.map((t) => <span key={t} className="tag">{t}</span>)}
        </div>
      )}
    </article>
  );
}
