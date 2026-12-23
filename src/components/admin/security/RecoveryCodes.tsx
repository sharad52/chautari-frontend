'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { newRecoveryCodesAction } from '@/app/admin/(panel)/security/actions';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleSecurity } from '@/lib/admin/security-state';

export type RecoveryCodesProps = {
  /** Unused codes, out of 10, from the backend. */
  left: number | null;
};

/**
 * "Make new codes": asks first, then needs the password (or a code) again.
 * The new codes live only in this component's state: a reload or Back shows
 * them no more, and they are never stored by the site.
 */
export function RecoveryCodes({ left }: RecoveryCodesProps) {
  const t = getDictionary('en').admin.security.codes;
  const [state, action, pending] = useActionState(newRecoveryCodesAction, idleSecurity);
  const [asking, setAsking] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [hidden, setHidden] = useState(0);
  const [copied, setCopied] = useState(false);
  const [seen, setSeen] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const answerAt = state.status === 'idle' ? 0 : state.at;
  if (answerAt !== seen) {
    setSeen(answerAt);
    setCopied(false);
    if (state.status === 'reauth') setReauthOpen(true);
  }
  const codes = state.status === 'codes' && hidden !== state.at ? state.codes : null;
  useEffect(() => {
    if (codes) heading.current?.focus();
  }, [codes]);

  async function copy(list: string[]) {
    try {
      await navigator.clipboard.writeText(list.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function download(list: string[]) {
    // Made in the browser from this answer only; nothing is uploaded or kept.
    const blob = new Blob([`${t.fileHeader}\n\n${list.join('\n')}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = t.fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (codes && state.status === 'codes') {
    return (
      <section aria-labelledby="new-codes-title" className="flex flex-col gap-4">
        <h3
          id="new-codes-title"
          ref={heading}
          tabIndex={-1}
          className="font-display text-xl font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
        >
          {t.newTitle}
        </h3>
        <p className="text-stone-700">{t.newLead}</p>
        <ul
          aria-label={t.list}
          className="grid grid-cols-2 gap-2 rounded-control bg-stone-100 p-4 font-mono text-base text-stone-900 sm:max-w-md"
        >
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            label={copied ? t.copied : t.copy}
            onClick={() => copy(codes)}
          />
          <Button variant="secondary" label={t.download} onClick={() => download(codes)} />
          <Button label={t.done} onClick={() => setHidden(state.at)} />
        </div>
      </section>
    );
  }

  // The dialogs sit outside the form: the re-auth dialog has a form of its own.
  return (
    <>
      <form ref={form} action={action} className="flex flex-col gap-4">
        {state.status === 'error' ? (
          <StepAlert message={state.message} focusKey={state.at} />
        ) : null}
        <p className="text-stone-700">{t.lead}</p>
        {left !== null ? (
          <p className="font-semibold text-stone-900">
            {t.left(left)} {left <= 3 ? <span className="text-brick-700">{t.low}</span> : null}
          </p>
        ) : null}
        <div>
          <Button
            variant="secondary"
            label={t.make}
            isLoading={pending}
            onClick={() => setAsking(true)}
          />
        </div>
      </form>
      <ConfirmDialog
        isOpen={asking}
        onOpenChange={setAsking}
        title={t.confirmTitle}
        body={t.confirmBody}
        confirmLabel={t.make}
        isPending={pending}
        onConfirm={() => {
          setAsking(false);
          form.current?.requestSubmit();
        }}
      />
      <ReauthDialog
        isOpen={reauthOpen}
        onOpenChange={setReauthOpen}
        onConfirmed={() => {
          setReauthOpen(false);
          form.current?.requestSubmit();
        }}
      />
    </>
  );
}
