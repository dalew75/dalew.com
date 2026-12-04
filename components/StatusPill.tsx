import type { State } from '@/lib/content';

const LABEL: Record<State, string> = { live: 'Live', beta: 'Beta', building: 'Building' };

export default function StatusPill({ state }: { state: State }) {
  return <span className={`pill ${state}`}>{LABEL[state]}</span>;
}
