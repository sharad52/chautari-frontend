'use client';

import { useMemo, useState } from 'react';
import { getUploadToken } from '@/app/admin/media-actions';
import { AdminField, fieldA11y } from '@/components/admin/AdminField';
import type { MediaOption } from '@/components/admin/ImagePicker';
import { createUploader } from '@/components/admin/imageUpload';
import { SlugField } from '@/components/admin/SlugField';
import { CountedInput } from '@/components/admin/CountedInput';
import { getDictionary } from '@/i18n';
import { controlStyles } from '@/components/ui/formStyles';
import { fieldId } from '@/lib/admin/field-ids';
import { cn } from '@/lib/cn';

type Err = string | undefined;

export type TextFieldProps = {
  path: string;
  label: string;
  defaultValue: string;
  maxLength: number;
  error?: Err;
  hint?: string | undefined;
  isOptional?: boolean;
  inputMode?: 'numeric' | 'decimal' | 'email' | 'tel' | 'url';
  type?: 'text' | 'email' | 'tel' | 'url' | 'date' | 'month';
  autoComplete?: string;
  className?: string;
};

/** A labelled single-line input whose name is the API path. */
export function TextField({
  path,
  label,
  defaultValue,
  maxLength,
  error,
  hint,
  isOptional,
  inputMode,
  type = 'text',
  autoComplete = 'off',
  className,
}: TextFieldProps) {
  const id = fieldId(path);
  return (
    <AdminField
      id={id}
      label={label}
      hint={hint}
      error={error}
      isOptional={isOptional}
      className={className}
    >
      <input
        name={path}
        type={type}
        defaultValue={defaultValue}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete={autoComplete}
        {...fieldA11y(id, { hint, error })}
        className={controlStyles}
      />
    </AdminField>
  );
}

export type SelectFieldProps = {
  path: string;
  label: string;
  /** The empty first choice; leave out when a value is always chosen. */
  placeholder?: string;
  defaultValue: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  error?: Err;
  hint?: string | undefined;
  isOptional?: boolean;
};

/** A native select: works with the keyboard and screen readers everywhere. */
export function SelectField({
  path,
  label,
  placeholder,
  defaultValue,
  options,
  error,
  hint,
  isOptional,
}: SelectFieldProps) {
  const id = fieldId(path);
  return (
    <AdminField id={id} label={label} hint={hint} error={error} isOptional={isOptional}>
      <select
        name={path}
        defaultValue={defaultValue}
        {...fieldA11y(id, { hint, error })}
        className={controlStyles}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </AdminField>
  );
}

export type CheckboxGroupProps = {
  path: string;
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  defaultValue: readonly string[];
  error?: Err;
  hint?: string | undefined;
  isOptional?: boolean;
};

/** Several choices sent under one name, as a labelled group. */
export function CheckboxGroup({
  path,
  label,
  options,
  defaultValue,
  error,
  hint,
  isOptional,
}: CheckboxGroupProps) {
  return (
    <AdminField
      id={fieldId(path)}
      label={label}
      hint={hint}
      error={error}
      isOptional={isOptional}
      isGroup
    >
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-11 items-center gap-2.5 text-stone-900">
            <input
              type="checkbox"
              name={path}
              value={o.value}
              defaultChecked={defaultValue.includes(o.value)}
              className="size-5 accent-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
            />
            {o.label}
          </label>
        ))}
      </div>
    </AdminField>
  );
}

export type NameSlugFieldsProps = {
  /** "name" or "title". */
  namePath: string;
  nameLabel: string;
  nameMaxLength: number;
  slugLabel: string;
  defaultName: string;
  defaultSlug: string;
  /** e.g. "/destinations/". */
  pathPrefix: string;
  isPublished: boolean;
  slugHint?: string;
  nameError?: Err;
  slugError?: Err;
  onEdit: () => void;
  className?: string;
};

/** A name or title, and the web address made from it until the owner edits it. */
export function NameSlugFields({
  namePath,
  nameLabel,
  nameMaxLength,
  slugLabel,
  defaultName,
  defaultSlug,
  pathPrefix,
  isPublished,
  slugHint,
  nameError,
  slugError,
  onEdit,
  className,
}: NameSlugFieldsProps) {
  const [name, setName] = useState(defaultName);
  const id = fieldId(namePath);
  return (
    <div className={cn('flex flex-col gap-5', className)}>
      <AdminField id={id} label={nameLabel} error={nameError}>
        <input
          name={namePath}
          value={name}
          maxLength={nameMaxLength}
          onChange={(e) => setName(e.target.value)}
          {...fieldA11y(id, { error: nameError })}
          className={controlStyles}
        />
      </AdminField>
      <SlugField
        id={fieldId('slug')}
        name="slug"
        label={slugLabel}
        sourceName={name}
        defaultValue={defaultSlug}
        pathPrefix={pathPrefix}
        isPublished={isPublished}
        {...(slugHint ? { hint: slugHint } : {})}
        error={slugError}
        onEdit={onEdit}
      />
    </div>
  );
}

/** The image library for a form, with uploads added to it as they finish. */
export function useMediaOptions(initial: MediaOption[]) {
  const [media, setMedia] = useState(initial);
  const upload = useMemo(() => createUploader(getUploadToken), []);
  const addMedia = (o: MediaOption) =>
    setMedia((xs) => (xs.some((x) => x.mediaId === o.mediaId) ? xs : [o, ...xs]));
  return { media, upload, addMedia };
}

/** Title and description for search engines; both optional. */
export function SeoFields({
  title,
  description,
  err,
  onEdit,
}: {
  title: string;
  description: string;
  err: (path: string) => string | undefined;
  onEdit: () => void;
}) {
  const s = getDictionary('en').admin.seo;
  return (
    <>
      <CountedInput
        id={fieldId('seo.title')}
        name="seo.title"
        label={s.title}
        error={err('seo.title')}
        defaultValue={title}
        maxLength={60}
        isOptional
        onEdit={onEdit}
      />
      <CountedInput
        id={fieldId('seo.description')}
        name="seo.description"
        label={s.description}
        error={err('seo.description')}
        defaultValue={description}
        maxLength={160}
        isOptional
        isMultiline
        onEdit={onEdit}
      />
    </>
  );
}
