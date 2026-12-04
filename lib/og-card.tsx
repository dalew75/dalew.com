// Branded 1200x630 link-preview cards in the dashboard style, rendered at build time with next/og.
import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = 'image/png';

const C = { bg: '#0a0d12', panel: '#10151c', line: '#1d2530', text: '#e6edf3', muted: '#8b98a8', accent: '#22d3ee', live: '#a3e635', beta: '#fbbf24' };

type Card = {
  label: string; // "// projects"
  title: string;
  subtitle?: string;
  state?: 'live' | 'beta' | 'building';
  photo?: string | null; // data: URL of the owner's photo, drawn as a circle
};

// No emoji here: next/og would fetch emoji images from a CDN while rendering.
export function ogCard({ label, title, subtitle, state, photo }: Card) {
  const stateColor = state === 'live' ? C.live : state === 'beta' ? C.beta : C.accent;
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: C.bg, color: C.text, padding: 48,
          backgroundImage: 'radial-gradient(circle at 85% 0%, rgba(34,211,238,0.24), rgba(10,13,18,0) 60%)',
        }}
      >
        <div style={{ display: 'flex', flex: 1, flexDirection: 'column', border: `2px solid ${C.line}`, borderRadius: 24, background: 'rgba(16,21,28,0.92)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 28px', borderBottom: `2px solid ${C.line}`, fontSize: 24, color: C.muted }}>
            <div style={{ width: 14, height: 14, borderRadius: 7, background: C.live }} />
            <div style={{ display: 'flex' }}>dalew.com</div>
            <div style={{ display: 'flex', marginLeft: 'auto', color: C.accent }}>{label}</div>
          </div>
          <div style={{ display: 'flex', flex: 1, flexDirection: 'column', justifyContent: 'center', padding: '0 56px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} width={168} height={168} alt="" style={{ borderRadius: 84, border: `4px solid ${C.accent}`, objectFit: 'cover' }} />
              ) : null}
              <div style={{ display: 'flex', fontSize: title.length > 34 ? 62 : 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>{title}</div>
            </div>
            {subtitle ? (
              <div style={{ display: 'flex', marginTop: 24, fontSize: 30, color: C.muted, lineHeight: 1.35, maxWidth: 980 }}>
                {subtitle.length > 125 ? `${subtitle.slice(0, 125).replace(/[\s,.:;]+\S*$/, '')}…` : subtitle}
              </div>
            ) : null}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', padding: '18px 28px', borderTop: `2px solid ${C.line}`, fontSize: 24, color: C.muted }}>
            <div style={{ display: 'flex' }}>Dale Wiggins · games, AI helpers and tools</div>
            {state ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto', color: stateColor, border: `2px solid ${stateColor}`, borderRadius: 999, padding: '4px 16px', textTransform: 'uppercase', fontSize: 20 }}>
                <div style={{ width: 10, height: 10, borderRadius: 5, background: stateColor }} />
                {state}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
