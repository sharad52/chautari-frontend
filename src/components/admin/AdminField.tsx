import type { ReactNode } from 'react';
import { labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';

/** Props for the control inside an AdminField: its id, and the hint and error linked to it. */
export function fieldA11y(
  id: string,
  { hint, error }: { hint?: string | undefined; error?: string | undefined },
) {
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null]
    .filter(Boolean)
    .join(' ');
  return {
    id,
    'aria-describedby': describedBy || undefined,
    'aria-invalid': error ? true : undefined,
  } as const;
}

export type AdminFieldProps = {
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  isOptional?: boolean;
  /** A group of controls (checkboxes): the label names the group instead of one control. */
  isGroup?: boolean;
  children: ReactNode;
  className?: string;
};

/**
 * One admin form field: a visible label, the control, help text and the
 * server's error in words (with an icon-free "Error:" prefix for screen readers).
 * Give the control `{...fieldA11y(id, { hint, error })}`.
 */
export function AdminField({
  id,
  label,
  hint,
  error,
  isOptional,
  isGroup,
  children,
  className,
}: AdminFieldProps) {
  const t = getDictionary('en').admin.form;
  const labelText = (
    <>
      {label}
      {isOptional ? (
        <span className="ml-2 text-sm font-normal text-stone-700">{t.optional}</span>
      ) : null}
    </>
  );
  const body = (
    <>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-semibold text-brick-700">
          <span className="sr-only">{t.errorPrefix} </span>
          {error}
        </p>
      ) : null}
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-stone-700">
          {hint}
        </p>
      ) : null}
    </>
  );
  if (isGroup) {
    return (
      <fieldset
        id={id}
        tabIndex={-1}
        aria-describedby={
          [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') ||
          undefined
        }
        className={cn('flex flex-col gap-1.5', className)}
      >
        <legend className={cn(labelStyles, 'mb-1.5')}>{labelText}</legend>
        {body}
      </fieldset>
    );
  }
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={labelStyles}>
        {labelText}
      </label>
      {body}
    </div>
  );
}
