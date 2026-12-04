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
        <p className="eyebrow">// off the keyboard</p>
        <ul className="life">
          <li><b>Baseball:</b> a night team in Lowell&apos;s Over Thirty league.</li>
          <li><b>Volleyball:</b> a backyard sand court, and indoor coed leagues in winter.</li>
          <li><b>Tennis:</b> Sunday-morning doubles.</li>
        </ul>
      </section>
    </div>
  );
}
