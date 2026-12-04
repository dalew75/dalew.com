import Image from 'next/image';

export const SOCIALS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/dalewiggins/', icon: '/assets/linkedin.png' },
  { label: 'X', href: 'https://x.com/dalew', icon: '/assets/twitter.ico' },
  { label: 'Instagram', href: 'https://www.instagram.com/dalew75/', icon: '/assets/instagram.png' },
  { label: 'GitHub', href: 'https://github.com/dalew75', icon: '/assets/github.ico' },
  { label: 'Substack', href: 'https://dalew75.substack.com/', icon: '/assets/substack.ico' },
  { label: 'Facebook', href: 'https://www.facebook.com/dalewig', icon: '/assets/facebook.png' },
];

export default function FollowBar() {
  return (
    <nav className="follow" aria-label="Follow me">
      {SOCIALS.map((s) => (
        <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer me">
          <Image src={s.icon} alt="" width={18} height={18} />
          {s.label}
        </a>
      ))}
    </nav>
  );
}
