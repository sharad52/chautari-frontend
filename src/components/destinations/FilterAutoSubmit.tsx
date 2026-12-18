'use client';

import { useEffect, useRef } from 'react';

/**
 * Put inside a filter form: when a list choice (select or radio) changes, the
 * form submits itself. Text and number fields still wait for the submit button,
 * so typing never reloads results. Without JavaScript nothing changes.
 */
export function FilterAutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form) return;
    function onChange(e: Event) {
      const el = e.target;
      const isChoice =
        el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === 'radio');
      if (isChoice) form!.requestSubmit();
    }
    form.addEventListener('change', onChange);
    return () => form.removeEventListener('change', onChange);
  }, []);

  return <span ref={ref} hidden />;
}
