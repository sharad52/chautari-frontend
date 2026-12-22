'use client';

import { useState } from 'react';
import { controlStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import { slugify } from '@/lib/admin/slug';
import { cn } from '@/lib/cn';
import { AdminField, fieldA11y } from './AdminField';

export type SlugFieldProps = {
  id: string;
  name: string;
  label: string;
  /** The live name the address follows until the owner edits the address. */
  sourceName: string;
  defaultValue: string;
  /** e.g. "/destinations/" */
  pathPrefix: string;
  isPublished: boolean;
  /** Replaces "The page will be at …", for content without a page of its own. */
  hint?: string;
  error?: string | undefined;
  onEdit?: () => void;
};

/**
 * The web address part. It follows the name (lowercase, hyphens) until the
 * owner types in it; "make it from the name again" brings that back. Warns
 * that changing a published address breaks links.
 */
export function SlugField({
  id,
  name,
  label,
  sourceName,
  defaultValue,
  pathPrefix,
  isPublished,
  hint: hintOverride,
  error,
  onEdit,
}: SlugFieldProps) {
  const t = getDictionary('en').admin.slug;
  const [isAuto, setIsAuto] = useState(defaultValue === '' || defaultValue === slugify(sourceName));
  const [own, setOwn] = useState(defaultValue);
  const value = isAuto ? slugify(sourceName) : own;
  const changed = isPublished && value !== defaultValue;
  const hint = hintOverride ?? t.hint(`${pathPrefix}${value || '…'}`);
  const a11y = fieldA11y(id, { hint, error });
  const warningId = `${id}-warning`;
  return (
    <AdminField id={id} label={label} hint={hint} error={error}>
      <div className="flex flex-wrap items-center gap-3">
        <input
          name={name}
          value={value}
          maxLength={80}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(e) => {
            setIsAuto(false);
            setOwn(e.target.value.toLowerCase());
            onEdit?.();
          }}
          {...a11y}
          aria-describedby={
            [a11y['aria-describedby'], changed ? warningId : null].filter(Boolean).join(' ') ||
            undefined
          }
          className={cn(controlStyles, 'min-w-0 flex-1 basis-64 font-mono text-sm')}
        />
        {!isAuto ? (
          <button
            type="button"
            onClick={() => {
              setIsAuto(true);
              onEdit?.();
            }}
            className="min-h-11 rounded-control px-1 font-semibold text-pipal-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
          >
            {t.reset}
          </button>
        ) : null}
      </div>
      {changed ? (
        <p
          id={warningId}
          className="rounded-control bg-marigold-100 px-3 py-2 text-sm text-stone-900"
        >
          {t.publishedWarning}
        </p>
      ) : null}
    </AdminField>
  );
}
