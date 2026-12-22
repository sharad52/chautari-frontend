'use client';

import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState, useTransition } from 'react';
import { adminKeepAliveAction, adminLogoutAction } from '@/app/admin/actions';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';

export type SessionTimerProps = {
  /** From GET /admin/auth/me, in the server's clock. */
  idleExpiresAt: string;
  absoluteExpiresAt: string;
  /** When the server asked the backend, to correct for this device's clock. */
  checkedAt: number;
};

/** Warn this long before the deadline: at 13 minutes of a 15-minute idle limit. */
export const WARN_MS = 2 * 60_000;
/** Ask the server this long after the deadline, so a slow clock never extends a session. */
const GRACE_MS = 5_000;
const CHANNEL = 'hst-admin-session';

type Limits = { idle: number; absolute: number; checkedAt: number };
const limitsOf = (p: SessionTimerProps): Limits => ({
  idle: Date.parse(p.idleExpiresAt),
  absolute: Date.parse(p.absoluteExpiresAt),
  checkedAt: p.checkedAt,
});

/**
 * Follows the session limits the server reports and warns before the idle
 * timeout. It only follows: the backend ends the session at its deadline
 * whatever happens here. At the deadline it asks the server once; if the
 * session is gone it goes to the login page. Tabs share new limits over
 * BroadcastChannel, so activity in one tab is not undone by another.
 */
export function SessionTimer(props: SessionTimerProps) {
  const t = getDictionary('en');
  const s = t.admin.session;
  const pathname = usePathname();
  const router = useRouter();
  const [limits, setLimits] = useState<Limits>(() => limitsOf(props));
  const [now, setNow] = useState<number | null>(null);
  const [isPending, startTransition] = useTransition();
  const skew = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);
  const firstPath = useRef(pathname);
  const logoutForm = useRef<HTMLFormElement>(null);
  const checking = useRef(false);

  // Server time = this device's time minus the skew measured at render.
  useEffect(() => {
    skew.current = Date.now() - limits.checkedAt;
  }, [limits.checkedAt]);

  useEffect(() => {
    const tick = () => setNow(Date.now() - skew.current);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel(CHANNEL);
    channel.current = bc;
    bc.onmessage = (e: MessageEvent<Limits>) => {
      setLimits((cur) => (e.data.idle > cur.idle ? e.data : cur));
    };
    return () => bc.close();
  }, []);

  function adopt(next: Limits) {
    setLimits(next);
    channel.current?.postMessage(next);
  }

  function goToLogin(reason: 'idle' | 'expired') {
    const back = encodeURIComponent(window.location.pathname + window.location.search);
    router.replace(`/admin/login?reason=${reason}&returnTo=${back}`);
  }

  function check(onGone: 'idle' | 'expired') {
    startTransition(async () => {
      const r = await adminKeepAliveAction();
      if (r.ok) {
        adopt({
          idle: Date.parse(r.idleExpiresAt),
          absolute: Date.parse(r.absoluteExpiresAt),
          checkedAt: r.checkedAt,
        });
      } else {
        goToLogin(onGone);
      }
      checking.current = false;
    });
  }

  const absoluteFirst = limits.absolute <= limits.idle;
  const deadline = Math.min(limits.idle, limits.absolute);
  const left = now === null ? Number.POSITIVE_INFINITY : deadline - now;
  const pastDeadline = left <= -GRACE_MS;

  const onNavigate = useEffectEvent(() => check('expired'));
  const onDeadline = useEffectEvent(() => {
    if (checking.current) return;
    checking.current = true;
    check(absoluteFirst ? 'expired' : 'idle');
  });

  // Moving between admin pages renewed the session on the server: ask for the new limits.
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    onNavigate();
  }, [pathname]);

  useEffect(() => {
    if (pastDeadline) onDeadline();
  }, [pastDeadline]);

  const warning = left <= WARN_MS;
  const secondsLeft = Math.max(0, Math.ceil(left / 1000));
  const minutes = Math.floor(secondsLeft / 60);
  const time = t.auth.duration(minutes, secondsLeft - minutes * 60);

  return (
    <>
      <form ref={logoutForm} action={adminLogoutAction} hidden />
      <Dialog isOpen={warning} onOpenChange={() => {}} purpose="required" width={440} padding={6}>
        {/* The countdown changes every second: render it only while the dialog is open. */}
        {warning ? (
          <>
            <DialogHeader title={s.warnTitle} />
            <p className="mt-2 text-stone-900 tabular-nums" data-testid="session-warning">
              {absoluteFirst ? s.warnAbsolute(time) : s.warnIdle(time)}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {absoluteFirst ? null : (
                <Button label={s.stay} isLoading={isPending} onClick={() => check('idle')} />
              )}
              <Button
                variant="secondary"
                label={s.logout}
                onClick={() => logoutForm.current?.requestSubmit()}
              />
            </div>
          </>
        ) : null}
      </Dialog>
    </>
  );
}
