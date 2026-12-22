// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const keepAlive = vi.fn();
const replace = vi.fn();
vi.mock('@/app/admin/actions', () => ({
  adminKeepAliveAction: () => keepAlive(),
  adminLogoutAction: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  useRouter: () => ({ replace }),
}));

const { SessionTimer } = await import('./SessionTimer');

const MIN = 60_000;
const start = Date.parse('2026-12-22T10:00:00Z');
const iso = (ms: number) => new Date(ms).toISOString();
const warning = () => screen.queryByTestId('session-warning');

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers({ now: start });
  keepAlive.mockReset();
  replace.mockReset();
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.open = false;
  };
});
afterEach(() => vi.useRealTimers());

const props = (idle = 15, absolute = 8 * 60) => ({
  idleExpiresAt: iso(start + idle * MIN),
  absoluteExpiresAt: iso(start + absolute * MIN),
  checkedAt: start,
});

describe('SessionTimer', () => {
  it('stays quiet for 13 minutes, then warns with a countdown', async () => {
    render(<SessionTimer {...props()} />);
    await advance(12 * MIN);
    expect(warning()).toBeNull();
    await advance(MIN + 1000);
    expect(warning()).toHaveTextContent('logged out in 1 min 59 s');
  });

  it('keeps the session when the visitor says so, with the limits the server returns', async () => {
    keepAlive.mockResolvedValue({
      ok: true,
      idleExpiresAt: iso(start + 29 * MIN),
      absoluteExpiresAt: iso(start + 8 * 60 * MIN),
      checkedAt: start + 14 * MIN,
    });
    render(<SessionTimer {...props()} />);
    await advance(14 * MIN);
    fireEvent.click(screen.getByRole('button', { name: 'Stay logged in' }));
    await advance(1000);
    expect(keepAlive).toHaveBeenCalledTimes(1);
    expect(warning()).toBeNull();
  });

  it('asks the server at the deadline and goes to the login page when the session is gone', async () => {
    keepAlive.mockResolvedValue({ ok: false, code: 'unauthorized' });
    render(<SessionTimer {...props()} />);
    await advance(15 * MIN);
    expect(keepAlive).not.toHaveBeenCalled(); // waits a few seconds past the deadline
    await advance(6000);
    expect(keepAlive).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith('/admin/login?reason=idle&returnTo=%2F');
  });

  it('does not offer to extend past the 8-hour limit', async () => {
    render(<SessionTimer {...props(15, 10)} />);
    await advance(8 * MIN + 1000);
    expect(warning()).toHaveTextContent('almost 8 hours');
    expect(screen.queryByRole('button', { name: 'Stay logged in' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it('corrects for a device clock that is wrong', async () => {
    // The device is 10 minutes fast: the server rendered at "start" but the device says start+10.
    vi.setSystemTime(start + 10 * MIN);
    render(<SessionTimer {...props()} />);
    await advance(12 * MIN);
    expect(warning()).toBeNull();
  });
});
