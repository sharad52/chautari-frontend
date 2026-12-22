// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SaveBar } from './SaveBar';

/** Astryx buttons have their own empty status region; ours is the one with text. */
const saveStatus = () => screen.getAllByRole('status').find((el) => el.textContent) ?? null;

describe('SaveBar', () => {
  it('stays hidden while nothing has changed', () => {
    render(<SaveBar formId="f" isDirty={false} state="idle" onDiscard={() => {}} />);
    expect(screen.queryByRole('region', { name: 'Save changes' })).toBeNull();
  });

  it('offers Save, which submits the form, and Discard', async () => {
    const user = userEvent.setup();
    const onDiscard = vi.fn();
    const onSubmit = vi.fn((e: SubmitEvent) => e.preventDefault());
    render(
      <>
        <form id="f" onSubmit={(e) => onSubmit(e.nativeEvent as SubmitEvent)} />
        <SaveBar formId="f" isDirty state="idle" onDiscard={onDiscard} />
      </>,
    );
    expect(saveStatus()).toHaveTextContent('You have unsaved changes.');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('says when it saved, and when it could not', () => {
    const { rerender } = render(
      <SaveBar formId="f" isDirty={false} state="saved" onDiscard={() => {}} />,
    );
    expect(saveStatus()).toHaveTextContent('All changes saved.');
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    rerender(<SaveBar formId="f" isDirty state="error" onDiscard={() => {}} />);
    expect(saveStatus()).toHaveTextContent('Could not save.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });
});
