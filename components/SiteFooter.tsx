import Link from 'next/link';
import FollowBar from '@/components/FollowBar';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <FollowBar />
        <p className="fine">
          Like what I make? <Link href="/tip">☕ Send a tip</Link>: coffee, PayPal, Venmo or crypto.
        </p>
        <p className="fine mono">© {new Date().getFullYear()} Dale Wiggins · built near Boston with an AI pair</p>
      </div>
    </footer>
  );
}
