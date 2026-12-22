'use client';

import { useEffect, useState } from 'react';

/**
 * Seconds left of a wait the server asked for. It counts down to a fixed
 * deadline, so a throttled background tab still ends on time. A new `key`
 * (a new answer from the server) starts it again.
 */
export function useCountdown(seconds: number, key: number): number {
  const [count, setCount] = useState({ key, left: seconds });
  if (count.key !== key) setCount({ key, left: seconds });

  useEffect(() => {
    if (seconds <= 0) return;
    const end = Date.now() + seconds * 1000;
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setCount({ key, left });
      if (left === 0) window.clearInterval(id);
    }, 250);
    return () => window.clearInterval(id);
  }, [key, seconds]);

  return count.key === key ? count.left : seconds;
}
