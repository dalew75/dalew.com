import Link from 'next/link';
import EmailLink from '@/components/EmailLink';
import ProjectCard from '@/components/ProjectCard';
import { listProjects } from '@/lib/content';

export default function Home() {
  const projects = listProjects();
  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <p className="eyebrow">Hi, I&apos;m Dale 👋</p>
            <h1>
              Tell me the problem. I&apos;ll build the thing that{' '}
              <span className="scribble">
                fixes it.
                <svg viewBox="0 0 200 20" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M2 14 C 40 4, 80 18, 120 9 S 180 6, 198 12" />
                </svg>
              </span>
            </h1>
            <p className="lede">
              I make games, AI assistants and the little systems that run my own day, after 25 years of building
              software for other people. If something&apos;s slowing you down, let&apos;s work smarter and grow
              together.
            </p>
            <div className="actions">
              <Link href="#making" className="btn btn-primary">See what I&apos;m making</Link>
              <Link href="#work" className="btn btn-ghost">Work with me</Link>
            </div>
          </div>
          <div className="portrait">
            {/* Placeholder until the owner's photo arrives (public/assets/dale.jpg). */}
            <div className="portrait-frame" role="img" aria-label="Dale Wiggins">
              <span className="initials">DW</span>
            </div>
            <span className="sticker s1">🤖 AI tinkerer</span>
            <span className="sticker s2">⚾ 3× champs</span>
            <span className="sticker s3">🏐 backyard sand court</span>
          </div>
        </div>
      </section>

      <section id="making" className="section alt">
        <div className="wrap">
          <div className="section-head">
            <div>
              <h2>What I&apos;m making</h2>
              <p>Games, apps and helpers, built for me and my friends first, then for anyone who wants them.</p>
            </div>
          </div>
          <div className="cards">
            {projects.map((p) => (
              <ProjectCard key={p.slug} project={p} />
            ))}
          </div>
        </div>
      </section>

      <section id="work" className="section">
        <div className="wrap">
          <div className="work">
            <h2>Work with me</h2>
            <p className="lede">
              Small business, side project or just a chore that eats your week? I build practical tools and AI
              helpers that take the busywork off your plate, so you can spend your time on what matters.
            </p>
            <ol className="steps">
              <li>
                <strong>Tell me what&apos;s slowing you down</strong>
                <span>A relaxed 30-minute chat about the problem, not the technology.</span>
              </li>
              <li>
                <strong>I build a small first version</strong>
                <span>Something you can use in days, not months, so we learn fast.</span>
              </li>
              <li>
                <strong>We grow it together</strong>
                <span>Keep what works, add what&apos;s next, and you own all of it.</span>
              </li>
            </ol>
            <p>
              Write to me at <EmailLink /> or say hi on{' '}
              <a href="https://www.linkedin.com/in/dalewiggins/" target="_blank" rel="noopener noreferrer">LinkedIn</a>.
            </p>
          </div>
        </div>
      </section>

      <section id="life" className="section alt">
        <div className="wrap">
          <div className="section-head">
            <div>
              <h2>Off the keyboard</h2>
              <p>When I&apos;m not building, I&apos;m usually chasing a ball.</p>
            </div>
          </div>
          <div className="stories">
            <article className="story">
              <div className="emoji">⚾</div>
              <div className="big">3 titles</div>
              <h3>Over Thirty Baseball</h3>
              <p>
                I quit after Little League and came back to it in 2018 in Lowell&apos;s Over Thirty leagues. My night
                team, the Mariners, lost in the semis my first year, then won the championship three years running.
              </p>
            </article>
            <article className="story">
              <div className="emoji">🏐</div>
              <div className="big">Since 2008</div>
              <h3>Volleyball, in our backyard</h3>
              <p>
                My wife and I built a sand court at our house in 2008 and put lights in it in 2019, so the games go
                late. Winters are indoor coed leagues around Littleton and Billerica.
              </p>
            </article>
            <article className="story">
              <div className="emoji">🎾</div>
              <div className="big">Sundays</div>
              <h3>Tennis</h3>
              <p>
                Singles in the Tennis Northeast League when I can fit it in, and a standing Sunday-morning doubles
                group I wouldn&apos;t miss. I even built the scorer we use for Queen &amp; King tournaments.
              </p>
            </article>
          </div>
        </div>
      </section>
    </>
  );
}
