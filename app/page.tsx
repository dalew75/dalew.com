import Link from 'next/link';
import JsonLd from '@/components/JsonLd';
import ProjectCard from '@/components/ProjectCard';
import { listProjects, readDoc } from '@/lib/content';
import { PERSON, SITE, pageMeta } from '@/lib/seo';

export const metadata = pageMeta({ description: SITE.description, path: '/', type: 'profile' });

export default function Home() {
  const projects = listProjects();
  const featured = projects.filter((p) => p.featured).slice(0, 3);
  const live = projects.filter((p) => p.state === 'live').length;
  const ticker = (readDoc('now')?.data.ticker || '').split('·').map((s) => s.trim()).filter(Boolean);

  return (
    <>
      <JsonLd data={{ '@type': 'ProfilePage', url: SITE.url, mainEntity: { '@id': PERSON['@id'] } }} />
      <section className="hero">
        <div className="wrap">
          <div>
            <p className="eyebrow">// hi, i&apos;m dale</p>
            <h1>
              Tell me the problem. I&apos;ll build the thing that <span className="hl">fixes it.</span>
            </h1>
            <p className="lede">
              I make games, AI assistants and the small systems that run my own day, after 25 years of building
              software for other people. Let&apos;s work smarter and grow.
            </p>
            <div className="actions">
              <Link href="/projects" className="btn btn-primary">See what I&apos;m building</Link>
              <Link href="/work-with-me" className="btn">Work with me →</Link>
            </div>
          </div>
          <aside className="idcard" aria-label="At a glance">
            <div className="bar"><i /><i /><i /><span>whoami</span></div>
            <div className="body">
              {/* Monogram until the owner's photo arrives. */}
              <div className="avatar" role="img" aria-label="Dale Wiggins">DW</div>
              <dl>
                <dt>name</dt><dd>Dale Wiggins</dd>
                <dt>role</dt><dd>builder, independent</dd>
                <dt>base</dt><dd>Boston area, MA</dd>
                <dt>stack</dt><dd>TS · Node · AI agents</dd>
                <dt>status</dt><dd style={{ color: 'var(--live)' }}>● open to ideas</dd>
              </dl>
            </div>
          </aside>
        </div>
      </section>

      <section className="wrap" aria-label="Stats">
        {ticker.length > 0 && (
          <div className="ticker" aria-label="Now building">
            <span className="label">NOW</span>
            <div className="track" aria-hidden="true">
              <div className="items">
                {[...ticker, ...ticker].map((t, i) => <span key={i}><b>›</b> {t}</span>)}
              </div>
            </div>
            <span className="skip">{ticker.join(', ')}</span>
          </div>
        )}
        <div className="stats">
          <div className="stat"><div className="k">years building</div><div className="v">25<small>+</small></div></div>
          <div className="stat"><div className="k">projects live</div><div className="v">{live}<small>/{projects.length}</small></div></div>
          <div className="stat"><div className="k">league titles</div><div className="v">3<small>⚾</small></div></div>
          <div className="stat"><div className="k">first website</div><div className="v">1998</div></div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">// featured</p>
              <h2>What I&apos;m building</h2>
            </div>
            <Link href="/projects" className="btn">All projects →</Link>
          </div>
          <div className="grid">
            {featured.map((p) => <ProjectCard key={p.slug} project={p} />)}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="band">
            <div>
              <p className="eyebrow">// work with me</p>
              <h2>Something slowing you down?</h2>
              <p>
                I build practical tools and AI helpers for small businesses and busy people: a small first version in
                days, then we grow it together.
              </p>
            </div>
            <Link href="/work-with-me" className="btn btn-primary">How it works →</Link>
          </div>
        </div>
      </section>
    </>
  );
}
