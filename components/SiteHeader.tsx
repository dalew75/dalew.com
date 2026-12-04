import Link from 'next/link';
import { readResume } from '@/lib/resume';

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="wrap">
        <Link href="/" className="brand">Dale Wiggins<span>.</span></Link>
        <nav className="nav" aria-label="Main">
          <Link href="/#making">Making</Link>
          <Link href="/now">Now</Link>
          {readResume() && <Link href="/resume">Resume</Link>}
          <Link href="/#work" className="cta">Work with me</Link>
        </nav>
      </div>
    </header>
  );
}
