// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Link from 'next/link';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useUnsavedChanges } from './useUnsavedChanges';

function Page({ isDirty, onNavigate }: { isDirty: boolean; onNavigate: () => void }) {
  useUnsavedChanges(isDirty);
  return (
    <>
      <Link
        href="/admin/faqs"
        onClick={(e) => {
          e.preventDefault();
          onNavigate();
        }}
      >
        FAQs
      </Link>
      <a href="/" target="_blank" onClick={(e) => e.preventDefault()}>
        View site
      </a>
    </>
  );
}

afterEach(() => vi.restoreAllMocks());

describe('useUnsavedChanges', () => {
  it('asks before leaving with unsaved changes, and stays when the owner says no', async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onNavigate = vi.fn();
    render(<Page isDirty onNavigate={onNavigate} />);
    await user.click(screen.getByRole('link', { name: 'FAQs' }));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('unsaved changes'));
    expect(onNavigate).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('link', { name: 'FAQs' }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });

  it('does not ask for a new tab, or when nothing changed', async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { rerender } = render(<Page isDirty onNavigate={() => {}} />);
    await user.click(screen.getByRole('link', { name: 'View site' }));
    rerender(<Page isDirty={false} onNavigate={() => {}} />);
    await user.click(screen.getByRole('link', { name: 'FAQs' }));
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks the browser to warn on reload or close', () => {
    render(<Page isDirty onNavigate={() => {}} />);
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
