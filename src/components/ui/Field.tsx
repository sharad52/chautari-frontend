import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { labelStyles } from './formStyles';

export type FieldProps = {
  /** id of the control inside, so the label is linked to it. */
  htmlFor: string;
  label: string;
  /** Extra help under the control. Give the control aria-describedby={`${htmlFor}-hint`}. */
  hint?: string;
  children: ReactNode;
  className?: string;
};

/** A visible label above one form control, with optional help text. */
export function Field({ htmlFor, label, hint, children, className }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className={labelStyles}>
        {label}
      </label>
      {children}
      {hint ? (
        <p id={`${htmlFor}-hint`} className="text-sm text-stone-700">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
