// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fromMajor } from '@/lib/money';
import { PeopleStep } from './PeopleStep';

function Harness({ max, start = 1 }: { max: number; start?: number }) {
  const [people, setPeople] = useState(start);
  return (
    <PeopleStep
      people={people}
      onChange={setPeople}
      max={max}
      min={1}
      pricePerPerson={fromMajor(62000, 'NPR')}
    />
  );
}

describe('PeopleStep', () => {
  it('works out the total in the package currency', async () => {
    const user = userEvent.setup();
    render(<Harness max={12} />);
    expect(screen.getByText('NPR 62,000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'One more person' }));
    await user.click(screen.getByRole('button', { name: 'One more person' }));
    expect(screen.getByLabelText('Number of people')).toHaveValue(3);
    expect(screen.getByText('NPR 186,000')).toBeInTheDocument();
    expect(screen.getByText('for 3 people')).toBeInTheDocument();
  });

  it('stops at the cap and at one', async () => {
    const user = userEvent.setup();
    render(<Harness max={2} />);
    const fewer = screen.getByRole('button', { name: 'One fewer person' });
    const more = screen.getByRole('button', { name: 'One more person' });
    expect(fewer).toBeDisabled();
    await user.click(more);
    expect(more).toBeDisabled();
    expect(screen.getByLabelText('Number of people')).toHaveValue(2);
    expect(screen.getByText(/up to 2 for this date/i)).toBeInTheDocument();
  });

  it('shows no total for a count over the cap', () => {
    render(<Harness max={2} start={5} />);
    expect(screen.queryByText(/NPR/)).not.toBeInTheDocument();
  });

  it('says how many the date needs and why the number changed', () => {
    render(
      <PeopleStep
        people={2}
        onChange={() => {}}
        max={4}
        min={2}
        pricePerPerson={fromMajor(48000, 'NPR')}
        notice="We changed the number."
      />,
    );
    expect(screen.getByLabelText('Number of people')).toHaveAccessibleDescription(
      'We changed the number. From 2 to 4 people for this date.',
    );
  });

  it('links the error to the input', () => {
    render(
      <PeopleStep
        people={5}
        onChange={() => {}}
        max={2}
        min={1}
        pricePerPerson={fromMajor(62000, 'NPR')}
        error="Not enough seats left for that many people."
      />,
    );
    const input = screen.getByLabelText('Number of people');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/not enough seats left/i);
  });
});
