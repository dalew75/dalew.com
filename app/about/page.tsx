import JsonLd from '@/components/JsonLd';
import { readDoc } from '@/lib/content';
import { renderMarkdown } from '@/lib/markdown';
import { PERSON, abs, breadcrumbs, pageMeta } from '@/lib/seo';

const doc = readDoc('about');

export const metadata = pageMeta({
  title: 'About',
  description: doc?.data.description || 'About Dale Wiggins.',
  path: '/about',
  type: 'profile',
});

export default function AboutPage() {
  return (
    <div className="wrap page">
      <JsonLd
        data={[
          breadcrumbs([{ name: 'About', path: '/about' }]),
          { '@type': 'ProfilePage', url: abs('/about'), mainEntity: { '@id': PERSON['@id'] } },
        ]}
      />
      <div className="page-head">
        <p className="eyebrow">// about</p>
        <h1>{doc?.data.title || 'About Dale'}</h1>
      </div>
      <article className="prose">{doc && renderMarkdown(doc.body)}</article>

      <section className="section" id="life">
        <div className="section-head">
          <div>
            <p className="eyebrow">// off the keyboard</p>
            <h2>When I&apos;m not building, I&apos;m chasing a ball</h2>
          </div>
        </div>
        <div className="stories">
          <article className="panel story">
            <div className="panel-top"><span>baseball</span><span>⚾</span></div>
            <div className="panel-body">
              <div className="big">3 titles</div>
              <h3>Over Thirty Baseball</h3>
              <p>
                I quit after Little League and came back in 2018 in Lowell&apos;s Over Thirty leagues. My night team, the
                Mariners, lost in the semis my first year, then won the championship three years running.
              </p>
            </div>
          </article>
          <article className="panel story">
            <div className="panel-top"><span>volleyball</span><span>🏐</span></div>
            <div className="panel-body">
              <div className="big">since 2008</div>
              <h3>A sand court in our backyard</h3>
              <p>
                My wife and I built a sand court at our house in 2008 and added lights in 2019, so the games go late.
                Winters are indoor coed leagues around Littleton and Billerica.
              </p>
            </div>
          </article>
          <article className="panel story">
            <div className="panel-top"><span>tennis</span><span>🎾</span></div>
            <div className="panel-body">
              <div className="big">sundays</div>
              <h3>Tennis</h3>
              <p>
                Singles in the Tennis Northeast League when I can fit it in, and a standing Sunday-morning doubles group
                I wouldn&apos;t miss. I even built the scorer we use for Queen &amp; King tournaments.
              </p>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
