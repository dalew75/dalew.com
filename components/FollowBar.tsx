import Image from 'next/image';
import { SOCIALS } from '@/lib/seo';

// rel="me" lets profile sites verify these links point back to this site.
export default function FollowBar() {
  return (
    <nav className="follow" aria-label="Follow me">
      {SOCIALS.map((s) => (
        <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer me" data-ga="select_content" data-ga-type="social" data-ga-id={s.label}>
          <Image src={s.icon} alt="" width={16} height={16} />
          {s.label}
        </a>
      ))}
    </nav>
  );
}
