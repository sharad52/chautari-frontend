'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import { useActionState, useEffect, useRef, useState } from 'react';
import { confirmRotationAction, startRotationAction } from '@/app/admin/(panel)/security/actions';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleSecurity } from '@/lib/admin/security-state';

/** Groups the key in fours so it is easier to type. */
const grouped = (secret: string) => secret.replace(/(.{4})/g, '$1 ').trim();

/**
 * Move to a new authenticator app: prove it is you with a code from the
 * current app, scan the new one, confirm with its first code. The current app
 * works until then; leaving half way changes nothing.
 */
export function AuthenticatorRotation() {
  const t = getDictionary('en').admin.security.authenticator;
  const [start, startAction, starting] = useActionState(startRotationAction, idleSecurity);
  const [confirm, confirmAction, confirming] = useActionState(confirmRotationAction, idleSecurity);
  const [reauthOpen, setReauthOpen] = useState(false);
  const [dropped, setDropped] = useState(0);
  const [code, setCode] = useState('');
  const [seenStart, setSeenStart] = useState(0);
  const [seenConfirm, setSeenConfirm] = useState(0);
  const startForm = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLParagraphElement>(null);

  const startAt = start.status === 'idle' ? 0 : start.at;
  if (startAt !== seenStart) {
    setSeenStart(startAt);
    if (start.status === 'reauth') setReauthOpen(true);
  }
  const confirmAt = confirm.status === 'idle' ? 0 : confirm.at;
  if (confirmAt !== seenConfirm) {
    setSeenConfirm(confirmAt);
    setCode('');
  }

  const moved = confirm.status === 'saved' && confirm.at > startAt;
  const lapsed = confirm.status === 'error' && !confirm.fields && confirm.at > startAt;
  const rotation =
    start.status === 'rotation' && dropped !== start.at && !moved && !lapsed ? start : null;
  useEffect(() => {
    if (rotation) heading.current?.focus();
  }, [rotation]);

  if (rotation) {
    const codeError = confirm.status === 'error' ? confirm.fields?.code : undefined;
    return (
      <form action={confirmAction} noValidate className="flex flex-col gap-5">
        {confirm.status === 'error' ? (
          <StepAlert message={confirm.message} focusKey={confirm.at} />
        ) : null}
        <ol className="flex list-decimal flex-col gap-5 pl-5 text-stone-900">
          <li>
            <p
              ref={heading}
              tabIndex={-1}
              className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
            >
              {t.step1}
            </p>
            <svg
              viewBox={`0 0 ${rotation.qr.size} ${rotation.qr.size}`}
              role="img"
              aria-label={t.qrLabel}
              shapeRendering="crispEdges"
              className="mt-3 size-52 rounded-control border border-stone-200 bg-stone-25 text-stone-900"
            >
              <path d={rotation.qr.d} fill="currentColor" />
            </svg>
            <details className="mt-3">
              <summary className="cursor-pointer font-semibold text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600">
                {t.manualTitle}
              </summary>
              <p className="mt-2 text-stone-700">{t.manualBody}</p>
              <p
                className="mt-2 rounded-control bg-stone-100 p-3 font-mono text-base break-all text-stone-900"
                data-testid="rotation-key"
              >
                {grouped(rotation.secret)}
              </p>
            </details>
          </li>
          <li>
            <p className="mb-3">{t.step2}</p>
            <TextInput
              id="rotation-code"
              htmlName="code"
              size="lg"
              inputMode="numeric"
              autoComplete="one-time-code"
              label={t.code}
              value={code}
              onChange={setCode}
              status={codeError ? { type: 'error', message: codeError } : undefined}
            />
          </li>
        </ol>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" label={t.confirm} isLoading={confirming} />
          <Button variant="secondary" label={t.cancel} onClick={() => setDropped(rotation.at)} />
        </div>
      </form>
    );
  }

  return (
    <>
      <form ref={startForm} action={startAction} className="flex flex-col gap-4">
        {moved ? <StepAlert message={confirm.message} tone="info" focusKey={confirm.at} /> : null}
        {lapsed ? <StepAlert message={confirm.message} focusKey={confirm.at} /> : null}
        {start.status === 'error' ? (
          <StepAlert message={start.message} focusKey={start.at} />
        ) : null}
        <p className="text-stone-700">{t.lead}</p>
        <p className="text-stone-700">{t.lostPhone}</p>
        <div>
          <Button type="submit" variant="secondary" label={t.start} isLoading={starting} />
        </div>
      </form>
      <ReauthDialog
        isOpen={reauthOpen}
        onOpenChange={setReauthOpen}
        isCodeOnly
        onConfirmed={() => {
          setReauthOpen(false);
          startForm.current?.requestSubmit();
        }}
      />
    </>
  );
}
