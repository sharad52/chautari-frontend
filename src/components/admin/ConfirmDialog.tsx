'use client';

import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';

export type ConfirmDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  /** Say exactly what will happen: "Delete the destination Gokyo Lakes? This cannot be undone." */
  body: string;
  confirmLabel: string;
  /** Destructive actions are shown in brick. */
  tone?: 'default' | 'danger';
  onConfirm: () => void;
  isPending?: boolean;
};

/**
 * Asks before an action that needs a yes. Focus starts on the close button
 * and Cancel comes before the action, so an accidental Enter never deletes
 * anything. The server action still checks
 * the session, the role and, where needed, re-auth.
 */
export function ConfirmDialog({
  isOpen,
  onOpenChange,
  title,
  body,
  confirmLabel,
  tone = 'default',
  onConfirm,
  isPending = false,
}: ConfirmDialogProps) {
  const t = getDictionary('en').admin.confirm;
  return (
    <Dialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!isPending) onOpenChange(open);
      }}
      purpose="form"
      width={460}
      padding={6}
    >
      <DialogHeader title={title} onOpenChange={isPending ? undefined : onOpenChange} />
      <p className="mt-3 text-stone-700">{body}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button
          variant="secondary"
          label={t.cancel}
          isDisabled={isPending}
          onClick={() => onOpenChange(false)}
        />
        <Button
          variant={tone === 'danger' ? 'destructive' : 'primary'}
          label={isPending ? t.working : confirmLabel}
          isLoading={isPending}
          onClick={onConfirm}
        />
      </div>
    </Dialog>
  );
}
