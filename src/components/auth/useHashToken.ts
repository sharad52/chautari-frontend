'use client';

import { useEffect, useSyncExternalStore } from 'react';

// A token, once found, is kept here: the address bar no longer has it.
let captured: string | null = null;

function readToken(): string | null {
  const match = /(?:^#|&)token=([A-Za-z0-9_-]{16,256})(?:&|$)/.exec(window.location.hash);
  if (match?.[1]) captured = match[1];
  return captured;
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/**
 * The token from an emailed link's fragment (#token=…), which browsers never
 * send to a server. Once read it is taken out of the address bar, so it does
 * not stay in history or get copied with the URL. Undefined until hydrated.
 */
export function useHashToken(): string | null | undefined {
  const token = useSyncExternalStore(subscribe, readToken, () => undefined);
  useEffect(() => {
    if (token && window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [token]);
  return token;
}
