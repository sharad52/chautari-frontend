// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CopyNumberButton } from './CopyNumberButton';

describe('CopyNumberButton', () => {
  it('copies the number and says so', async () => {
    const user = userEvent.setup();
    render(<CopyNumberButton value="HST-7K3M9Q" />);
    await user.click(screen.getByRole('button', { name: 'Copy number' }));
    expect(await navigator.clipboard.readText()).toBe('HST-7K3M9Q');
    expect(screen.getByText('Copied')).toBeVisible();
  });

  it('says what to do when the browser refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('NotAllowedError'));
    render(<CopyNumberButton value="HST-7K3M9Q" />);
    await user.click(screen.getByRole('button', { name: 'Copy number' }));
    expect(screen.getByText(/Could not copy/)).toBeVisible();
  });
});
