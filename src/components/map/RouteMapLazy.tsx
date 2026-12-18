'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import type { RouteMapProps } from './RouteMap';

const RouteMap = dynamic(() => import('./RouteMap').then((m) => m.RouteMap), {
  ssr: false,
  loading: () => null,
});

export type RouteMapLazyProps = RouteMapProps & {
  /** Accessible name of the map region, for example "Map of the Langtang Valley route". */
  label: string;
  loadingText: string;
  className?: string;
};

/**
 * Holds the map's space from the start (no layout shift) and downloads Leaflet
 * only when the map is about to scroll into view, to save data on slow phones.
 */
export function RouteMapLazy({ label, loadingText, className, ...map }: RouteMapLazyProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      // Very old browsers: load the map straight away.
      const id = setTimeout(() => setVisible(true), 0);
      return () => clearTimeout(id);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      role="region"
      aria-label={label}
      className={cn(
        'relative isolate z-0 aspect-4/3 overflow-hidden rounded-card border border-stone-200 bg-stone-100 sm:aspect-video',
        className,
      )}
    >
      {visible ? (
        <RouteMap {...map} />
      ) : (
        <p className="flex h-full items-center justify-center text-stone-700">{loadingText}</p>
      )}
    </div>
  );
}
