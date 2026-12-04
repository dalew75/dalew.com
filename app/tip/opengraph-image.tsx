import { OG_SIZE, OG_TYPE, ogCard } from '@/lib/og-card';

export const alt = 'Send Dale Wiggins a tip';
export const size = OG_SIZE;
export const contentType = OG_TYPE;

export default function Image() {
  return ogCard({ label: '// tip jar', title: 'Send a tip', subtitle: 'Coffee, PayPal, Venmo or crypto. Thank you!' });
}
