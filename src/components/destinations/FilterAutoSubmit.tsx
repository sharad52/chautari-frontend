'use client';

import { useEffect, useRef } from 'react';

/**
 * Put inside a filter form: when a list choice (select or radio) changes, the
 * form submits itself. Text and number fields still wait for the submit button,
 * so typing never reloads results. Without JavaScript nothing changes.
 *
 * Pass `values` (field name to value, from the URL) to keep the fields in step
 * with the results after "Clear all filters" or the Back button. They are set in
 * place, so the field being used keeps its focus.
 */
export function FilterAutoSubmit({ values }: { values?: Record<string, string> }) {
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

  const key = JSON.stringify(values ?? {});
  const syncedKey = useRef<string | null>(null);
  useEffect(() => {
    const form = ref.current?.closest('form');
    if (!form || syncedKey.current === key) return;
    const isFirst = syncedKey.current === null;
    syncedKey.current = key;
    if (isFirst) {
      // On a slow connection a choice can be made before this code arrives: use it.
      const early = Object.entries(JSON.parse(key) as Record<string, string>).some(
        ([name, value]) => {
          const el = form.elements.namedItem(name);
          return el instanceof HTMLSelectElement && el.value !== value;
        },
      );
      if (early) form.requestSubmit();
      return;
    }
    for (const [name, value] of Object.entries(JSON.parse(key) as Record<string, string>)) {
      const el = form.elements.namedItem(name);
      const isField = el instanceof HTMLInputElement || el instanceof HTMLSelectElement;
      if (isField && el.value !== value) el.value = value;
    }
  }, [key]);

  return <span ref={ref} hidden />;
}
