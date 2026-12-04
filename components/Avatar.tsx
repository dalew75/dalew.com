import { readPhotoMeta } from '@/lib/data';

// The owner's photo (set from the Admin tools; served by /photo), or the DW monogram until there is one.
// Pages using it render per request (force-dynamic), so a build never bakes in a missing photo.
export default function Avatar({ className = 'avatar' }: { className?: string }) {
  const meta = readPhotoMeta();
  if (!meta) {
    return <div className={className} role="img" aria-label="Dale Wiggins">DW</div>;
  }
  // eslint-disable-next-line @next/next/no-img-element -- tiny square served from the data dir, not an optimisable asset
  return <img className={className} src={`/photo?v=${meta.updatedAt}`} alt="Dale Wiggins" width={512} height={512} />;
}
