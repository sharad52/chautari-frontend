'use client';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export type SaveBarProps = {
  /** The form's id: Save submits it. */
  formId: string;
  isDirty: boolean;
  state: SaveState;
  onDiscard: () => void;
  /** Shown when state is 'error'; defaults to a general message. */
  errorMessage?: string;
};

/**
 * Sticks to the bottom of the screen while a form has changes, and says what
 * happened after Save. The status is announced to screen readers. Put a
 * bottom padding on the form so the bar never covers the last field.
 */
export function SaveBar({ formId, isDirty, state, onDiscard, errorMessage }: SaveBarProps) {
  const t = getDictionary('en').admin.saveBar;
  const visible = isDirty || state === 'saving' || state === 'saved' || state === 'error';
  const message =
    state === 'saving'
      ? t.saving
      : state === 'error'
        ? (errorMessage ?? t.failed)
        : state === 'saved' && !isDirty
          ? t.saved
          : t.unsaved;
  return (
    <section
      aria-label={t.region}
      hidden={!visible}
      className="sticky bottom-0 z-10 -mx-4 mt-8 border-t border-stone-200 bg-stone-25 px-4 py-3 shadow-lift sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          role="status"
          className={cn(
            'flex items-center gap-2 font-semibold',
            state === 'error' ? 'text-brick-700' : 'text-stone-900',
          )}
        >
          {state === 'saved' && !isDirty ? (
            <Icon name="check" className="size-5 text-pipal-700" />
          ) : null}
          {state === 'error' ? <Icon name="info" className="size-5" /> : null}
          {message}
        </p>
        {isDirty || state === 'error' ? (
          <div className="flex gap-3">
            <Button
              variant="ghost"
              label={t.discard}
              isDisabled={state === 'saving'}
              onClick={onDiscard}
            />
            <Button type="submit" form={formId} label={t.save} isLoading={state === 'saving'} />
          </div>
        ) : null}
      </div>
    </section>
  );
}
