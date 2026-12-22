// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormState } from '@/lib/auth-forms';
import { answerKey, FormAlert, retryAfterOf } from './FormAlert';
import { useCountdown } from './useCountdown';

function Harness({ state }: { state: FormState }) {
  const waitLeft = useCountdown(retryAfterOf(state), answerKey(state));
  return (
    <>
      <FormAlert state={state} waitLeft={waitLeft} sentMessage="Link sent." />
      <button type="submit" disabled={waitLeft > 0}>
        Log in
      </button>
    </>
  );
}

describe('FormAlert with the rate-limit countdown', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows the wait, counts it down and then lets the visitor try again', () => {
    render(<Harness state={{ status: 'error', code: 'rate_limited', retryAfter: 62, at: 1 }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Too many tries');
    expect(screen.getByTestId('retry-wait')).toHaveTextContent('You can try again in 1 min 02 s.');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByTestId('retry-wait')).toHaveTextContent('59 seconds');

    act(() => vi.advanceTimersByTime(59_000));
    expect(screen.queryByTestId('retry-wait')).toBeNull();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
  });

  it('starts again for a new answer, and moves focus to it', () => {
    const { rerender } = render(
      <Harness state={{ status: 'error', code: 'rate_limited', retryAfter: 5, at: 1 }} />,
    );
    act(() => vi.advanceTimersByTime(5000));
    rerender(<Harness state={{ status: 'error', code: 'rate_limited', retryAfter: 30, at: 2 }} />);
    expect(screen.getByTestId('retry-wait')).toHaveTextContent('30 seconds');
    expect(document.activeElement).toContainElement(screen.getByRole('alert'));
  });

  it('gives the generic message for wrong credentials, and a status for sent links', () => {
    const { rerender } = render(
      <Harness state={{ status: 'error', code: 'invalid_credentials', at: 1 }} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Email or password is incorrect.');
    rerender(<Harness state={{ status: 'sent', at: 2 }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Link sent.');
  });
});
