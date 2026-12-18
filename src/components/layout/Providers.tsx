'use client';

import { LinkProvider } from '@astryxdesign/core/Link';
import { Theme } from '@astryxdesign/core/theme';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { chautariTheme } from '@/themes/built/chautari';

/** Astryx setup: our theme (light only) and Next's Link for every Astryx link. */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <Theme theme={chautariTheme} mode="light">
      <LinkProvider component={Link}>{children}</LinkProvider>
    </Theme>
  );
}
