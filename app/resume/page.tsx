import Link from 'next/link';
import { notFound } from 'next/navigation';
import EmailLink from '@/components/EmailLink';
import JsonLd from '@/components/JsonLd';
import PrintButton from '@/components/PrintButton';
import { renderMarkdown } from '@/lib/markdown';
import { readResume } from '@/lib/resume';
import { breadcrumbs, pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Resume',
  description:
    'Resume of Dale Wiggins: senior full stack engineer and software architect with 25+ years, now building AI agents, automation and real-time systems.',
  path: '/resume',
  type: 'profile',
});

export default function ResumePage() {
  const markdown = readResume();
  if (!markdown) notFound();
  return (
    <div className="wrap page">
      <JsonLd data={breadcrumbs([{ name: 'Resume', path: '/resume' }])} />
      <div className="page-head">
        <p className="eyebrow no-print">// resume</p>
        <h1>Dale Wiggins</h1>
        <p><EmailLink /> · <Link href="/">dalew.com</Link></p>
      </div>
      <p className="no-print"><PrintButton /></p>
      <article className="resume prose">{renderMarkdown(markdown)}</article>
    </div>
  );
}
