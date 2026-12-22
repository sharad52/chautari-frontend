// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormState } from '@/lib/auth-forms';

const reauth = vi.fn<(prev: FormState, form: FormData) => Promise<FormState>>();
vi.mock('@/app/admin/actions', () => ({
  adminReauthAction: (prev: FormState, form: FormData) => reauth(prev, form),
}));

const { ReauthDialog } = await import('./ReauthDialog');

beforeEach(() => {
  reauth.mockReset();
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

describe('ReauthDialog', () => {
  it('sends the password, shows a wrong one, and reports success once', async () => {
    const user = userEvent.setup();
    const onConfirmed = vi.fn();
    reauth
      .mockResolvedValueOnce({ status: 'error', code: 'invalid_credentials', at: 1 })
      .mockResolvedValueOnce({ status: 'sent', at: 2 });
    render(<ReauthDialog isOpen onOpenChange={() => {}} onConfirmed={onConfirmed} />);

    await user.click(screen.getByLabelText('Password'));
    await user.paste('not it');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Those details didn't work.");
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(onConfirmed).not.toHaveBeenCalled();

    await user.click(screen.getByLabelText('Password'));
    await user.paste('the right one');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(onConfirmed).toHaveBeenCalledTimes(1));
    expect(reauth.mock.calls[1]?.[1].get('password')).toBe('the right one');
  });

  it('can use a code from the app instead', async () => {
    const user = userEvent.setup();
    reauth.mockResolvedValue({ status: 'sent', at: 3 });
    render(<ReauthDialog isOpen onOpenChange={() => {}} onConfirmed={() => {}} />);
    await user.click(screen.getByRole('button', { name: 'Use a code from the app instead' }));
    await user.click(screen.getByLabelText('6-digit code'));
    await user.paste('123 456');
    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(reauth).toHaveBeenCalled());
    const form = reauth.mock.calls[0]?.[1];
    expect(form?.get('code')).toBe('123 456');
    expect(form?.has('password')).toBe(false);
  });
});
