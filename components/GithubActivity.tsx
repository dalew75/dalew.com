import { GITHUB_USER, recentContributions } from '@/lib/github';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The last ~2 months of GitHub contributions, GitHub-style: one column per week, one square per day.
// Renders nothing if GitHub can't be read, so the whoami card simply looks as it did before.
export default async function GithubActivity() {
  const weeks = await recentContributions();
  if (!weeks?.length) return null;

  const days = weeks.flat();
  const total = days.reduce((n, d) => n + d.count, 0);
  const capped = days.some((d) => d.capped);
  const summary = `${total.toLocaleString('en-US')}${capped ? '+' : ''} contributions in the last ${weeks.length} weeks`;

  // A month label over the first week that starts in that month (skipped on the first column if the month is cut short).
  const months = weeks.map((w, i) => {
    const m = Number(w[0].date.slice(5, 7)) - 1;
    const prev = i > 0 ? Number(weeks[i - 1][0].date.slice(5, 7)) - 1 : -1;
    if (m === prev) return '';
    if (i === 0 && Number(w[0].date.slice(8, 10)) > 14) return '';
    return MONTHS[m];
  });

  return (
    <a className="gh" href={`https://github.com/${GITHUB_USER}`} target="_blank" rel="noopener noreferrer" aria-label={`GitHub: ${summary}`}>
      <span className="gh-head">github · last {weeks.length} weeks</span>
      <span className="gh-months" aria-hidden="true">
        {months.map((m, i) => <span key={i}>{m}</span>)}
      </span>
      <span className="gh-grid" aria-hidden="true">
        {weeks.map((w, i) => (
          <span className="gh-week" key={w[0].date}>
            {w.map((d) => <span key={d.date} className={`gh-d l${d.level}`} title={d.label || d.date} />)}
            {i === weeks.length - 1 && Array.from({ length: 7 - w.length }, (_, k) => <span key={`f${k}`} className="gh-d gh-future" />)}
          </span>
        ))}
      </span>
      <span className="gh-foot">
        <span className="gh-total"><b>{total.toLocaleString('en-US')}{capped ? '+' : ''}</b> contributions</span>
        <span className="gh-legend" aria-hidden="true">
          Less <i className="gh-d l0" /><i className="gh-d l1" /><i className="gh-d l2" /><i className="gh-d l3" /><i className="gh-d l4" /> More
        </span>
      </span>
    </a>
  );
}
