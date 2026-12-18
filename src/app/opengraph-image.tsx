import { ImageResponse } from 'next/og';
import { brandShapes } from '@/components/brand/brandShapes';
import { getDictionary } from '@/i18n';
import { readColorTokens, token } from '@/lib/theme-tokens';

const t = getDictionary('en');

export const alt = `${t.site.name}: ${t.site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The site-wide share image, drawn at build time from the design tokens. */
export default async function OpengraphImage() {
  const c = await readColorTokens();
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 56,
        padding: '0 96px',
        background: token(c, 'pipal-800'),
        color: token(c, 'stone-50'),
      }}
    >
      <svg
        width="260"
        height="260"
        viewBox="0 0 64 64"
        style={{ borderRadius: 130, overflow: 'hidden', flexShrink: 0 }}
      >
        {brandShapes.map((s, i) => (
          <path key={i} d={s.d} fill={token(c, s.token)} />
        ))}
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', width: 700 }}>
        <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2 }}>{t.site.name}</div>
        <div style={{ fontSize: 44, marginTop: 8, color: token(c, 'marigold-100') }}>
          {t.site.tagline}
        </div>
        <div style={{ fontSize: 28, marginTop: 32, color: token(c, 'pipal-100'), lineHeight: 1.4 }}>
          {t.site.description}
        </div>
      </div>
    </div>,
    size,
  );
}
