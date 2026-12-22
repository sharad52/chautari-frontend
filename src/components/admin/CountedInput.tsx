'use client';

import { useState } from 'react';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { AdminField, fieldA11y } from './AdminField';

export type CountedInputProps = {
  id: string;
  name: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  defaultValue: string;
  maxLength: number;
  isOptional?: boolean;
  isMultiline?: boolean;
  onEdit?: () => void;
};

/** A text field with a live "n of max characters" counter, for short limited texts (summary, SEO). */
export function CountedInput({
  id,
  name,
  label,
  hint,
  error,
  defaultValue,
  maxLength,
  isOptional,
  isMultiline,
  onEdit,
}: CountedInputProps) {
  const t = getDictionary('en').admin.form;
  const [value, setValue] = useState(defaultValue);
  const a11y = fieldA11y(id, { hint, error });
  const countId = `${id}-count`;
  const props = {
    name,
    value,
    maxLength,
    onChange: (e: { target: { value: string } }) => {
      setValue(e.target.value);
      onEdit?.();
    },
    ...a11y,
    'aria-describedby': [a11y['aria-describedby'], countId].filter(Boolean).join(' '),
  };
  return (
    <AdminField id={id} label={label} hint={hint} error={error} isOptional={isOptional}>
      {isMultiline ? (
        <textarea rows={3} {...props} className={cn(controlStyles, 'leading-relaxed')} />
      ) : (
        <input {...props} className={controlStyles} />
      )}
      <p id={countId} className="text-sm text-stone-700 tabular-nums">
        {t.characters(value.length, maxLength)}
      </p>
    </AdminField>
  );
}
