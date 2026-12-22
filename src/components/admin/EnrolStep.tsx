'use client';

import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import Link from 'next/link';
import { useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { adminEnrolAction } from '@/app/admin/actions';
import { answerKey, FormAlert, retryAfterOf } from '@/components/auth/FormAlert';
import { fieldStatus } from '@/components/auth/formState';
import { linkClass } from '@/components/auth/LoginForm';
import { useCountdown } from '@/components/auth/useCountdown';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { getDictionary } from '@/i18n';
import { idleState } from '@/lib/auth-forms';

export type EnrolStepProps = {
  /** From the server: ready to enrol, not allowed any more, or no pending step. */
  status: 'ready' | 'not_allowed' | 'missing';
  /** The key to type by hand when the QR code cannot be scanned. */
  secret?: string;
  /** The QR code, drawn on the server. */
  qr?: ReactNode;
  returnTo: string;
};

/** Groups the key in fours so it is easier to type. */
const grouped = (secret: string) => secret.replace(/(.{4})/g, '$1 ').trim();

/**
 * First-login MFA enrolment. After the code is confirmed the recovery codes
 * are shown once, from the action's answer. The page around this component
 * may render again without a pending step (the cookie is gone by then), so
 * the codes stay in this component's state, not in server props.
 */
export function EnrolStep({ status, secret, qr, returnTo }: EnrolStepProps) {
  const t = getDictionary('en').admin;
  const [state, action, pending] = useActionState(adminEnrolAction, idleState);
  const [code, setCode] = useState('');
  const [seen, setSeen] = useState(0);
  const key = answerKey(state);
  if (key !== seen) {
    setSeen(key);
    setCode('');
  }
  const waitLeft = useCountdown(retryAfterOf(state), key);

  if (state.status === 'enrolled') {
    return <RecoveryCodes codes={state.recoveryCodes} next={state.next} />;
  }
  if (status !== 'ready' || !secret) {
    return (
      <div className="flex flex-col gap-4">
        <p role="alert" className="font-semibold text-brick-700">
          {status === 'not_allowed' ? t.enrol.notAllowed : t.enrol.ended}
        </p>
        <p>
          <Link href="/admin/login" className={linkClass}>
            {t.verify.startAgain}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <FormAlert state={state} waitLeft={waitLeft} messages={t.errors} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <ol className="flex list-decimal flex-col gap-5 pl-5 text-stone-900">
        <li>
          <p>{t.enrol.step1}</p>
          <div className="mt-3">{qr}</div>
          <details className="mt-3">
            <summary className="cursor-pointer font-semibold text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600">
              {t.enrol.manualTitle}
            </summary>
            <p className="mt-2 text-stone-700">{t.enrol.manualBody}</p>
            <p
              className="mt-2 rounded-control bg-stone-100 p-3 font-mono text-base break-all text-stone-900"
              data-testid="manual-key"
            >
              {grouped(secret)}
            </p>
          </details>
        </li>
        <li>
          <p className="mb-3">{t.enrol.step2}</p>
          <TextInput
            id="enrol-code"
            htmlName="code"
            size="lg"
            inputMode="numeric"
            autoComplete="one-time-code"
            label={t.verify.code}
            description={t.verify.codeHint}
            value={code}
            onChange={setCode}
            status={fieldStatus(state, 'code', t.verify.fieldErrors.code)}
          />
        </li>
      </ol>
      <Button
        type="submit"
        size="lg"
        label={pending ? getDictionary('en').auth.working : t.enrol.submit}
        isLoading={pending}
        isDisabled={waitLeft > 0}
      />
    </form>
  );
}

function RecoveryCodes({ codes, next }: { codes: string[]; next: string }) {
  const t = getDictionary('en').admin.enrol;
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="codes-title" className="flex flex-col gap-5">
      <h2
        id="codes-title"
        ref={heading}
        tabIndex={-1}
        className="font-display text-2xl font-semibold text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
      >
        {t.codesTitle}
      </h2>
      <p className="text-stone-700">{t.codesLead}</p>
      <ul
        aria-label={t.codesList}
        className="grid grid-cols-2 gap-2 rounded-control bg-stone-100 p-4 font-mono text-base text-stone-900"
      >
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div>
        <Button variant="secondary" label={copied ? t.copied : t.copy} onClick={copy} />
      </div>
      <CheckboxInput label={t.saved} value={saved} onChange={setSaved} />
      {saved ? (
        <ButtonLink href={next} size="lg" label={t.continue} />
      ) : (
        <Button size="lg" label={t.continue} isDisabled />
      )}
    </section>
  );
}
