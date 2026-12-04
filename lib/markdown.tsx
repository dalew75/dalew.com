import type { ReactNode } from 'react';

// The small markdown subset the content files use: ## / ### headings, "- " lists, paragraphs,
// **bold**, _emphasis_ and [links](https://...). Underscores inside words (file_names) stay as they are.
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*.+?\*\*|(?<!\w)_.+?_(?!\w)|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^_.+_$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link && /^(https:\/\/|\/)/.test(link[2])) {
      const external = link[2].startsWith('https://');
      return (
        <a key={i} href={link[2]} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {link[1]}
        </a>
      );
    }
    return part;
  });
}

export function renderMarkdown(markdown: string): ReactNode[] {
  const out: ReactNode[] = [];
  let items: ReactNode[] = [];
  const flush = () => {
    if (items.length) out.push(<ul key={`ul${out.length}`}>{items}</ul>);
    items = [];
  };
  markdown.split(/\r?\n/).forEach((line, i) => {
    if (line.startsWith('- ')) {
      items.push(<li key={i}>{inline(line.slice(2))}</li>);
      return;
    }
    flush();
    const heading = line.match(/^(#{1,3}) (.*)$/);
    if (heading) {
      // Pages own the only h1, so a file's "# Title" becomes an h2.
      const Tag = heading[1].length === 3 ? 'h3' : 'h2';
      out.push(<Tag key={i}>{inline(heading[2])}</Tag>);
    } else if (line.trim()) {
      out.push(<p key={i}>{inline(line)}</p>);
    }
  });
  flush();
  return out;
}
