// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FilterAutoSubmit } from './FilterAutoSubmit';

function setup() {
  const submit = vi.fn((e: SubmitEvent) => e.preventDefault());
  render(
    <form onSubmit={(e) => submit(e.nativeEvent as SubmitEvent)}>
      <label htmlFor="region">Region</label>
      <select id="region" name="region" defaultValue="">
        <option value="">Any region</option>
        <option value="everest">Everest</option>
      </select>
      <label htmlFor="q">Search</label>
      <input id="q" name="q" />
      <FilterAutoSubmit />
    </form>,
  );
  return { submit, user: userEvent.setup() };
}

describe('FilterAutoSubmit', () => {
  it('submits the form when a select changes', async () => {
    const { submit, user } = setup();
    await user.selectOptions(screen.getByLabelText('Region'), 'everest');
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('does not submit while typing in a text field', async () => {
    const { submit, user } = setup();
    await user.type(screen.getByLabelText('Search'), 'langtang');
    await user.tab();
    expect(submit).not.toHaveBeenCalled();
  });
});
