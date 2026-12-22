'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { RichText } from '@/components/content/RichText';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon, type IconName } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { applyFormat, type FormatKind } from '@/lib/rich-text-edit';
import { AdminField, fieldA11y } from './AdminField';

const BUTTONS: Array<{ kind: FormatKind; icon: IconName }> = [
  { kind: 'heading', icon: 'heading' },
  { kind: 'bold', icon: 'bold' },
  { kind: 'italic', icon: 'italic' },
  { kind: 'bullets', icon: 'list' },
  { kind: 'numbers', icon: 'numbers' },
  { kind: 'link', icon: 'link' },
];

export type RichTextFieldProps = {
  id: string;
  name: string;
  label: string;
  defaultValue: string;
  maxLength: number;
  error?: string | undefined;
  isOptional?: boolean;
  onChange?: (value: string) => void;
};

/**
 * A text box for the site's rich text, with buttons that insert the allowed
 * formatting and a preview drawn by the same renderer as the public page.
 * The server checks the text again; the preview never renders HTML.
 */
export function RichTextField({
  id,
  name,
  label,
  defaultValue,
  maxLength,
  error,
  isOptional,
  onChange,
}: RichTextFieldProps) {
  const t = getDictionary('en').admin;
  const [value, setValue] = useState(defaultValue);
  const box = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<[number, number] | null>(null);

  useLayoutEffect(() => {
    const sel = pendingSelection.current;
    if (!sel || !box.current) return;
    pendingSelection.current = null;
    box.current.focus();
    box.current.setSelectionRange(sel[0], sel[1]);
  });

  function update(next: string) {
    setValue(next);
    onChange?.(next);
  }

  function format(kind: FormatKind) {
    const el = box.current;
    if (!el) return;
    const edit = applyFormat(value, el.selectionStart, el.selectionEnd, kind);
    pendingSelection.current = [edit.start, edit.end];
    update(edit.value);
  }

  const counterId = `${id}-count`;
  const a11y = fieldA11y(id, { hint: t.richText.help, error });

  return (
    <AdminField id={id} label={label} hint={t.richText.help} error={error} isOptional={isOptional}>
      <div
        role="toolbar"
        aria-label={t.richText.toolbar}
        aria-controls={id}
        className="flex flex-wrap gap-1 rounded-t-control border border-b-0 border-stone-500 bg-stone-100 p-1"
      >
        {BUTTONS.map((b) => (
          <button
            key={b.kind}
            type="button"
            aria-label={t.richText[b.kind]}
            title={t.richText[b.kind]}
            onClick={() => format(b.kind)}
            className="inline-flex size-11 items-center justify-center rounded-control text-stone-900 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
          >
            <Icon name={b.icon} className="size-5" />
          </button>
        ))}
      </div>
      <textarea
        ref={box}
        name={name}
        rows={10}
        maxLength={maxLength}
        value={value}
        onChange={(e) => update(e.target.value)}
        {...a11y}
        aria-describedby={[a11y['aria-describedby'], counterId].filter(Boolean).join(' ')}
        className={cn(controlStyles, 'min-h-48 rounded-t-none font-sans leading-relaxed')}
      />
      <p id={counterId} className="text-sm text-stone-700 tabular-nums">
        {t.form.characters(value.length, maxLength)}
      </p>
      <section
        aria-label={t.richText.preview}
        className="rounded-control border border-dashed border-stone-300 bg-stone-25 p-4"
      >
        <p className="mb-2 text-sm font-semibold text-stone-700">{t.richText.preview}</p>
        {value.trim() ? (
          <RichText text={value} className="text-base" />
        ) : (
          <p className="text-stone-700">{t.richText.previewEmpty}</p>
        )}
      </section>
    </AdminField>
  );
}
