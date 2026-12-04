import JsonLd from '@/components/JsonLd';
import { readDoc } from '@/lib/content';
import { renderMarkdown } from '@/lib/markdown';
import { breadcrumbs, pageMeta } from '@/lib/seo';

const doc = readDoc('now');

export const metadata = pageMeta({
  title: 'Now',
  description: doc?.data.description || 'What Dale Wiggins is doing now.',
  path: '/now',
});

export default function NowPage() {
  return (
    <div className="wrap page">
      <JsonLd data={breadcrumbs([{ name: 'Now', path: '/now' }])} />
      <div className="page-head">
        <p className="eyebrow">// now</p>
        <h1>{doc?.data.title || "What I'm doing now"}</h1>
      </div>
      {doc?.data.updated && (
        <div className="meta-row">
          <span className="pill live">updated</span>
          <time dateTime={doc.data.updated}>{doc.data.updated}</time>
        </div>
      )}
      <article className="prose">{doc && renderMarkdown(doc.body)}</article>
    </div>
  );
}
