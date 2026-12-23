'use client';

import { useActionState, useRef, useState } from 'react';
import {
  revokeOtherSessionsAction,
  revokeSessionAction,
} from '@/app/admin/(panel)/security/actions';
import { ConfirmDialog } from '@/components/admin/ConfirmDialog';
import { DataTable } from '@/components/admin/DataTable';
import { StepAlert } from '@/components/booking/flow/StepAlert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import { idleSecurity, type SecurityActionState } from '@/lib/admin/security-state';
import { formatTimestamp } from '@/lib/dates';

/** One session as the server prepared it: no tokens, no raw browser string. */
export type SessionListRow = {
  id: string;
  device: string;
  ipPrefix: string | null;
  createdAt: string;
  lastSeenAt: string;
  current: boolean;
};

const latest = (a: SecurityActionState, b: SecurityActionState) => {
  const at = (s: SecurityActionState) => (s.status === 'idle' ? 0 : s.at);
  return at(a) >= at(b) ? a : b;
};

/** Your sessions, with "Sign out" for each other one and for all of them at once. */
export function SessionList({ rows }: { rows: SessionListRow[] }) {
  const t = getDictionary('en').admin.security.sessions;
  const [one, revokeOne, revokingOne] = useActionState(revokeSessionAction, idleSecurity);
  const [all, revokeAll, revokingAll] = useActionState(revokeOtherSessionsAction, idleSecurity);
  const [asking, setAsking] = useState(false);
  const allForm = useRef<HTMLFormElement>(null);
  const answer = latest(one, all);
  const others = rows.filter((r) => !r.current).length;
  const c = t.columns;

  return (
    <div className="flex flex-col gap-4">
      {answer.status === 'error' ? (
        <StepAlert message={answer.message} focusKey={answer.at} />
      ) : null}
      {answer.status === 'saved' ? (
        <StepAlert message={answer.message} tone="info" focusKey={answer.at} />
      ) : null}
      <p className="text-stone-700">{t.lead}</p>
      <DataTable
        caption={t.caption}
        rows={rows}
        rowKey={(r) => r.id}
        columns={[
          {
            key: 'device',
            header: c.device,
            isPrimary: true,
            cell: (r) => (
              <span className="flex flex-wrap items-center gap-2">
                {r.device}
                {r.current ? <Badge label={t.thisDevice} tone="green" /> : null}
              </span>
            ),
          },
          {
            key: 'ip',
            header: c.ip,
            cell: (r) => <span className="tabular-nums">{r.ipPrefix ?? ''}</span>,
          },
          {
            key: 'started',
            header: c.started,
            cell: (r) => <time dateTime={r.createdAt}>{formatTimestamp(r.createdAt)}</time>,
          },
          {
            key: 'lastSeen',
            header: c.lastSeen,
            cell: (r) => <time dateTime={r.lastSeenAt}>{formatTimestamp(r.lastSeenAt)}</time>,
          },
          {
            key: 'action',
            header: c.action,
            align: 'end',
            isLabelHiddenOnPhones: true,
            cell: (r) =>
              r.current ? null : (
                <form action={revokeOne}>
                  <input type="hidden" name="id" value={r.id} />
                  <Button
                    type="submit"
                    variant="secondary"
                    label={t.signOut}
                    aria-label={t.signOutLabel(r.device)}
                    isDisabled={revokingOne}
                  />
                </form>
              ),
          },
        ]}
      />
      {others === 0 ? (
        <p className="text-stone-700">{t.onlyThis}</p>
      ) : (
        <>
          <form ref={allForm} action={revokeAll}>
            <Button
              type="button"
              variant="secondary"
              label={t.signOutOthers}
              isLoading={revokingAll}
              onClick={() => setAsking(true)}
            />
          </form>
          <ConfirmDialog
            isOpen={asking}
            onOpenChange={setAsking}
            title={t.confirmOthersTitle}
            body={t.confirmOthersBody}
            confirmLabel={t.signOutOthers}
            tone="danger"
            isPending={revokingAll}
            onConfirm={() => {
              setAsking(false);
              allForm.current?.requestSubmit();
            }}
          />
        </>
      )}
    </div>
  );
}
