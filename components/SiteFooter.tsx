import FollowBar from '@/components/FollowBar';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <FollowBar />
        <p className="fine">
          Like what I make? <a href="https://www.buymeacoffee.com/dalew" target="_blank" rel="noopener noreferrer">Buy me a coffee</a>
          {' '}or <a href="https://www.paypal.com/paypalme/dalew75" target="_blank" rel="noopener noreferrer">send a tip</a>.
        </p>
        <p className="fine">© {new Date().getFullYear()} Dale Wiggins · Made near Boston, with an AI pair at my side.</p>
      </div>
    </footer>
  );
}
