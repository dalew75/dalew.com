import ContactForm from '@/components/ContactForm';
import JsonLd from '@/components/JsonLd';
import { PERSON, SSH_COMMAND, abs, breadcrumbs, pageMeta } from '@/lib/seo';

const DESCRIPTION =
  'Hire Dale Wiggins to build practical tools, automations and AI assistants for your small business or project: a small first version in days, then grow it together.';

export const metadata = pageMeta({ title: 'Work with me', description: DESCRIPTION, path: '/work-with-me' });

const FAQ = [
  {
    q: 'What kind of problems do you take on?',
    a: 'Anything where people repeat the same steps every day: sorting email, chasing paperwork, scheduling, reports, a spreadsheet that has outgrown itself, or a customer-facing app you wish existed.',
  },
  {
    q: 'Do I need to know anything about AI or code?',
    a: "No. You explain the problem in plain words; I explain the options the same way, and I build the part that's worth building.",
  },
  {
    q: 'How fast can we start?',
    a: 'The first chat costs nothing. A small first version usually takes days, not months, so you see something working before deciding what comes next.',
  },
  {
    q: 'Who owns what you build?',
    a: 'You do: the code, the accounts and the data. I can keep running it for you, or hand it over.',
  },
  {
    q: 'What about my private data?',
    a: 'Private data stays private. I default to tools that keep it on hardware you or I control, and I tell you plainly when something would leave it.',
  },
];

export default function WorkWithMePage() {
  return (
    <div className="wrap page">
      <JsonLd
        data={[
          breadcrumbs([{ name: 'Work with me', path: '/work-with-me' }]),
          {
            '@type': 'Service',
            name: 'Custom tools, automation and AI assistants',
            description: DESCRIPTION,
            url: abs('/work-with-me'),
            provider: { '@id': PERSON['@id'] },
            areaServed: 'Worldwide (based near Boston, MA)',
            serviceType: ['Software development', 'Workflow automation', 'AI assistant development'],
          },
          {
            '@type': 'FAQPage',
            mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
          },
        ]}
      />
      <div className="page-head">
        <p className="eyebrow">// work with me</p>
        <h1>Work with me</h1>
        <p>
          Small business, side project, or a chore that eats your week: I build practical tools and AI helpers that take
          the busywork off your plate, so you can work smarter and grow.
        </p>
      </div>

      <section className="section" style={{ paddingTop: 0 }}>
        <ol className="steps">
          <li><strong>Tell me what&apos;s slowing you down</strong><span>A relaxed 30-minute chat about the problem, not the technology.</span></li>
          <li><strong>I build a small first version</strong><span>Something you can use in days, so we learn fast and cheap.</span></li>
          <li><strong>We grow it together</strong><span>Keep what works, add what&apos;s next, and you own all of it.</span></li>
        </ol>
      </section>

      <section className="section" id="request" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <div>
            <p className="eyebrow">// start here</p>
            <h2>Tell me what you need</h2>
          </div>
        </div>
        <ContactForm />
        {SSH_COMMAND && (
          <p className="cf-ssh">
            Live in a terminal? <code>{SSH_COMMAND}</code> and type <code>work-with-me</code>. Same questions, same inbox.
          </p>
        )}
      </section>

      <section className="section two">
        <div className="list-panel">
          <h3>Good fits</h3>
          <ul>
            <li><b>Small businesses</b> drowning in email, scheduling or paperwork.</li>
            <li><b>Teams</b> running on a spreadsheet that has outgrown itself.</li>
            <li><b>Clubs and leagues</b> that need sign-ups, scoring or brackets.</li>
            <li><b>Makers and artists</b> who want a shop or site they can run themselves.</li>
          </ul>
        </div>
        <div className="list-panel">
          <h3>Things I&apos;ve built</h3>
          <ul>
            <li><b>A tournament scorer</b> that replaced a shared spreadsheet (<a href="/projects/queen-king">Queen &amp; King</a>).</li>
            <li><b>An online art shop</b> with checkout (<a href="/projects/fairyboo">Fairyboo</a>).</li>
            <li><b>A voice assistant</b> and alerts that talk (<a href="/projects/home-lab">my AI helpers</a>).</li>
            <li><b>Real-time apps</b> where everyone&apos;s phone updates at once (<a href="/projects/squares">Squares</a>).</li>
          </ul>
        </div>
      </section>

      <section className="section faq">
        <div className="section-head"><h2>Questions</h2></div>
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </section>

      <p className="cf-alt">
        Prefer LinkedIn?{' '}
        <a href="https://www.linkedin.com/in/dalewiggins/" target="_blank" rel="noopener noreferrer" data-ga="generate_lead" data-ga-type="contact" data-ga-id="linkedin">Message me there ↗</a>
      </p>
    </div>
  );
}
