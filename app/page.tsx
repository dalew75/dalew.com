import Link from 'next/link';
import Avatar from '@/components/Avatar';
import GithubActivity from '@/components/GithubActivity';
import JsonLd from '@/components/JsonLd';
import ProjectCard from '@/components/ProjectCard';
import { readDoc } from '@/lib/content';
import { siteProjects } from '@/lib/projects';
import { PERSON, SITE, pageMeta } from '@/lib/seo';

// Rendered per request so the profile photo is always current, on whichever slot serves it (the GitHub activity graph is cached 30 min).
export const dynamic = 'force-dynamic';

export const metadata = pageMeta({ description: SITE.description, path: '/', type: 'profile' });

export default async function Home() {
  const projects = siteProjects();
  const featured = projects.filter((p) => p.featured).slice(0, 3);
  const live = projects.filter((p) => p.state === 'live').length;
  const ticker = (readDoc('now')?.data.ticker || '').split('·').map((s) => s.trim()).filter(Boolean);

  return (
    <>
      <JsonLd data={{ '@type': 'ProfilePage', url: SITE.url, mainEntity: { '@id': PERSON['@id'] } }} />
      <section className="hero">
        <div className="wrap">
          <article className="idcard" aria-label="Who I am">
            <div className="bar"><i /><i /><i /><span>whoami</span></div>
            <div className="body">
              <Avatar />
              <div className="who">
                <h1>Dale Wiggins</h1>
                <dl>
                  <dt>role</dt><dd>builder, independent</dd>
                  <dt>base</dt><dd>Boston area, MA</dd>
                  <dt>stack</dt><dd>TS · Node · AI agents</dd>
                  <dt>status</dt><dd className="ok">● open to ideas</dd>
                </dl>
              </div>
              <GithubActivity />
              <div className="pitch">
                <p className="lede">
                  I make AI assistants, apps and the small systems that run my own day, after 25 years of building
                  software for other people. Let&apos;s work smarter and grow.
                </p>
                <div className="actions">
                  <Link href="/projects" className="btn btn-primary">See what I&apos;m building</Link>
                  <Link href="/work-with-me" className="btn">Work with me →</Link>
                </div>
              </div>
            </div>
          </article>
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
          <div className="stat"><div className="k">independent since</div><div className="v">2021</div></div>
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
