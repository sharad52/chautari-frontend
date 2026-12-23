'use client';

import { useActionState, useRef, useState } from 'react';
import {
  cancelDeparture,
  deleteDeparture,
  saveDeparture,
} from '@/app/admin/(panel)/packages/actions';
import { AdminField, fieldA11y } from '@/components/admin/AdminField';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { FormSection } from '@/components/admin/FormSection';
import { ReauthDialog } from '@/components/admin/ReauthDialog';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { DepartureState, DepartureValues } from '@/lib/admin/departure-form';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { DepartureRow } from '@/server/admin/packages';

const idle: DepartureState = { status: 'idle' };
const tones: Record<DepartureRow['status'], BadgeTone> = {
  open: 'green',
  closed: 'neutral',
  cancelled: 'brick',
};

export type DeparturesSectionProps = {
  /** Null until the package is saved. */
  packageId: string | null;
  departures: DepartureRow[];
  /** 'YYYY-MM-DD' in Nepal, from the server: dates before it have departed. */
  today: string;
};

/**
 * The package's dates, each saved on its own (D3): add, change day or seats,
 * open or close, cancel (asks for the password) and delete (only unbooked).
 */
export function DeparturesSection({ packageId, departures, today }: DeparturesSectionProps) {
  const l = getDictionary('en').admin.packages.dates;
  const [editing, setEditing] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [target, setTarget] = useState<DepartureRow | null>(null);
  const [ask, setAsk] = useState<'cancel' | 'remove' | null>(null);
  const [reauthOpen, setReauthOpen] = useState(false);
  const cancelForm = useRef<HTMLFormElement>(null);
  const removeForm = useRef<HTMLFormElement>(null);

  const done = (s: DepartureState) => {
    if (s.status === 'saved') setAnnouncement(s.message);
    if (s.status === 'reauth') setReauthOpen(true);
    return s;
  };
  const [cancelState, cancelAction, cancelPending] = useActionState(
    async (prev: DepartureState, fd: FormData) => done(await cancelDeparture(prev, fd)),
    idle,
  );
  const [removeState, removeAction, removePending] = useActionState(
    async (prev: DepartureState, fd: FormData) => done(await deleteDeparture(prev, fd)),
    idle,
  );
  const error = [cancelState, removeState]
    .filter((s): s is Extract<DepartureState, { status: 'error' }> => s.status === 'error')
    .sort((a, b) => b.at - a.at)[0];

  if (!packageId) {
    return (
      <FormSection title={l.title} description={l.description}>
        <p className="text-stone-700">{l.saveFirst}</p>
      </FormSection>
    );
  }

  const date = (d: DepartureRow) => formatDate(d.startDate);

  return (
    <FormSection title={l.title} description={l.description}>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {error ? (
        <p role="alert" className="rounded-control bg-brick-100 px-3 py-2 text-brick-700">
          {error.message}
        </p>
      ) : null}

      {departures.length === 0 ? (
        <p className="text-stone-700">{l.empty}</p>
      ) : (
        <ul
          aria-label={l.caption}
          className="divide-y divide-stone-200 rounded-card border border-stone-200 bg-stone-25"
        >
          {departures.map((d) => {
            const isBooked = d.seatsBooked + d.seatsHeld > 0;
            const isPast = d.startDate < today;
            return (
              <li key={d.id} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <p className="min-w-36 font-semibold tabular-nums">
                    <time dateTime={d.startDate}>{date(d)}</time>
                  </p>
                  <Badge
                    label={isPast && d.status !== 'cancelled' ? l.departed : l.status[d.status]}
                    tone={isPast ? 'neutral' : tones[d.status]}
                  />
                  <p className="text-sm text-stone-700 tabular-nums">
                    {l.seats(d.seatsBooked, d.seatsTotal, d.seatsLeft)}
                    {d.seatsHeld > 0 ? `, ${l.held(d.seatsHeld)}` : ''}
                  </p>
                  <div className="ml-auto flex flex-wrap gap-2">
                    {d.status !== 'cancelled' && !isPast ? (
                      <>
                        <Button
                          variant="ghost"
                          label={editing === d.id ? l.close : l.edit(date(d))}
                          icon={<Icon name="edit" className="size-4" />}
                          onClick={() => setEditing(editing === d.id ? null : d.id)}
                        />
                        <Button
                          variant="ghost"
                          label={l.cancel(date(d))}
                          icon={<Icon name="x" className="size-4" />}
                          onClick={() => {
                            setTarget(d);
                            setAsk('cancel');
                          }}
                        />
                      </>
                    ) : null}
                    {!isBooked ? (
                      <Button
                        variant="ghost"
                        label={l.remove(date(d))}
                        icon={<Icon name="trash" className="size-4" />}
                        onClick={() => {
                          setTarget(d);
                          setAsk('remove');
                        }}
                      />
                    ) : null}
                  </div>
                </div>
                {editing === d.id ? (
                  <DepartureForm
                    key={`${d.id}-${d.version}`}
                    packageId={packageId}
                    departure={d}
                    onSaved={(message) => {
                      setEditing(null);
                      setAnnouncement(message);
                    }}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="rounded-card border border-dashed border-stone-300 p-4">
        <h3 className="font-display text-lg font-semibold">{l.addTitle}</h3>
        <DepartureForm packageId={packageId} departure={null} onSaved={setAnnouncement} />
      </div>

      <form ref={cancelForm} action={cancelAction} hidden>
        <input type="hidden" name="packageId" value={packageId} />
        <input type="hidden" name="id" value={target?.id ?? ''} />
        <input type="hidden" name="version" value={target?.version ?? ''} />
      </form>
      <form ref={removeForm} action={removeAction} hidden>
        <input type="hidden" name="packageId" value={packageId} />
        <input type="hidden" name="id" value={target?.id ?? ''} />
      </form>

      {ask && target ? (
        <ConfirmDialog
          isOpen
          onOpenChange={(open) => {
            if (!open) setAsk(null);
          }}
          title={ask === 'cancel' ? l.cancelTitle : l.removeTitle}
          body={
            ask === 'cancel'
              ? l.cancelBody(date(target), target.seatsBooked)
              : l.removeBody(date(target))
          }
          confirmLabel={ask === 'cancel' ? l.cancelConfirm : l.removeConfirm}
          tone="danger"
          isPending={cancelPending || removePending}
          onConfirm={() => {
            const kind = ask;
            setAsk(null);
            if (kind === 'cancel') setReauthOpen(true);
            else removeForm.current?.requestSubmit();
          }}
        />
      ) : null}
      <ReauthDialog
        isOpen={reauthOpen}
        onOpenChange={setReauthOpen}
        onConfirmed={() => {
          setReauthOpen(false);
          cancelForm.current?.requestSubmit();
        }}
      />
    </FormSection>
  );
}

/** Add a date (no departure) or change one. Its own form, posted on its own. */
function DepartureForm({
  packageId,
  departure,
  onSaved,
}: {
  packageId: string;
  departure: DepartureRow | null;
  onSaved: (message: string) => void;
}) {
  const l = getDictionary('en').admin.packages.dates;
  const [formKey, setFormKey] = useState(0);
  const [state, action, pending] = useActionState(async (prev: DepartureState, fd: FormData) => {
    const next = await saveDeparture(prev, fd);
    if (next.status === 'saved') {
      onSaved(next.message);
      setFormKey((k) => k + 1);
    }
    return next;
  }, idle);
  const prefix = departure ? `dep-${departure.id}` : 'dep-new';
  const values: DepartureValues =
    state.status === 'invalid'
      ? state.values
      : {
          startDate: departure?.startDate ?? '',
          seatsTotal: departure ? String(departure.seatsTotal) : '',
          status: departure?.status === 'closed' ? 'closed' : 'open',
        };
  const errors = state.status === 'invalid' ? state.fieldErrors : {};
  const field = (name: string) => `${prefix}-${name}`;

  return (
    <form
      key={state.status === 'invalid' ? `invalid-${state.at}` : `form-${formKey}`}
      action={action}
      className="mt-3 flex flex-col gap-3"
    >
      <input type="hidden" name="packageId" value={packageId} />
      {departure ? (
        <>
          <input type="hidden" name="id" value={departure.id} />
          <input type="hidden" name="version" value={departure.version} />
        </>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-[12rem_8rem_1fr]">
        <AdminField id={field('startDate')} label={l.startDate} error={errors.startDate}>
          <input
            type="date"
            name="startDate"
            defaultValue={values.startDate}
            {...fieldA11y(field('startDate'), { error: errors.startDate })}
            className={controlStyles}
          />
        </AdminField>
        <AdminField id={field('seatsTotal')} label={l.seatsTotal} error={errors.seatsTotal}>
          <input
            name="seatsTotal"
            inputMode="numeric"
            maxLength={2}
            autoComplete="off"
            defaultValue={values.seatsTotal}
            {...fieldA11y(field('seatsTotal'), { error: errors.seatsTotal })}
            className={controlStyles}
          />
        </AdminField>
        <AdminField id={field('status')} label={l.openOrClosed} error={errors.status}>
          <select
            name="status"
            defaultValue={values.status}
            {...fieldA11y(field('status'), { error: errors.status })}
            className={controlStyles}
          >
            <option value="open">{l.statusOptions.open}</option>
            <option value="closed">{l.statusOptions.closed}</option>
          </select>
        </AdminField>
      </div>
      {state.status === 'error' ? (
        <p role="alert" className="text-brick-700">
          {state.message}
        </p>
      ) : null}
      {errors.form ? (
        <p role="alert" className="text-brick-700">
          {errors.form}
        </p>
      ) : null}
      <Button
        type="submit"
        variant={departure ? 'primary' : 'secondary'}
        label={departure ? l.save : l.add}
        icon={departure ? undefined : <Icon name="plus" className="size-5" />}
        isLoading={pending}
        className={cn('w-fit')}
      />
    </form>
  );
}
