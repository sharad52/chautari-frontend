import { ImageResponse } from 'next/og';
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
        gap: 64,
        padding: '0 96px',
        background: token(c, 'pipal-800'),
        color: token(c, 'stone-50'),
      }}
    >
      <svg
        width="260"
        height="260"
        viewBox="0 0 64 64"
        fill="none"
        stroke={token(c, 'marigold-400')}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M32 7c-8.5 0-15.5 4.6-16.6 11.2C9.8 19.4 7.4 25 10.4 29.2c2.8 3.9 8.2 4.2 11.5 2 2.9 2.7 6.6 3.8 10.1 3.8s7.2-1.1 10.1-3.8c3.3 2.2 8.7 1.9 11.5-2 3-4.2.6-9.8-5-11C47.5 11.6 40.5 7 32 7Z" />
        <path d="M32 47V35M32 41l-5.5-4.5M32 38.5l5-3.5" />
        <path d="M19 47h26v5H19zM11 52h42v5H11z" />
      </svg>
      <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 700 }}>
        <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>{t.site.name}</div>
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
