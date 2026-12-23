'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';

export type CopyNumberButtonProps = { value: string; className?: string };

/** Copies the booking number and says whether it worked. */
export function CopyNumberButton({ value, className }: CopyNumberButtonProps) {
  const d = getDictionary('en').bookingFlow.copy;
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  async function copy() {
    try {
      // Missing on plain http addresses, and the browser can refuse it.
      await navigator.clipboard.writeText(value);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" label={d.button} onClick={() => void copy()} />
        <p role="status" className="font-semibold">
          {result === 'copied' ? d.copied : result === 'failed' ? d.failed : ''}
        </p>
      </div>
    </div>
  );
}
