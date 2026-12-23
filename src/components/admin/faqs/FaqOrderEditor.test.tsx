// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FaqOrderState } from '@/server/admin/faqs';
import { FaqOrderEditor } from './FaqOrderEditor';

const sent: Array<{ ids: string[]; versions: string[] }> = [];
let reply: FaqOrderState = { status: 'idle' };
vi.mock('@/app/admin/(panel)/faqs/actions', () => ({
  saveFaqOrder: vi.fn(async (_prev: FaqOrderState, form: FormData) => {
    sent.push({
      ids: form.getAll('ids').map(String),
      versions: form.getAll('versions').map(String),
    });
    return reply;
  }),
}));

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const items = [
  { id: A, version: 3, question: 'Do I need a permit?', status: 'published' as const },
  { id: B, version: 5, question: 'Can I pay in dollars?', status: 'draft' as const },
];
const order = () =>
  within(screen.getByRole('list', { name: /in order/ }))
    .getAllByRole('listitem')
    .map((li) => li.textContent ?? '');

beforeEach(() => {
  sent.length = 0;
});

describe('FaqOrderEditor', () => {
  it('moves a question, announces it, and sends the order with each version', async () => {
    reply = { status: 'saved', at: 1 };
    render(<FaqOrderEditor scope="general" placeName="Everywhere" items={items} />);
    expect(screen.getByRole('button', { name: 'Move up: Do I need a permit?' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Move up: Can I pay in dollars?' }));
    expect(order()[0]).toContain('Can I pay in dollars?');
    expect(screen.getByText('Can I pay in dollars? moved to 1 of 2.')).toBeInTheDocument();
    expect(screen.getByText(/Save it to show it on the site/)).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save order' }));
    });
    expect(sent).toEqual([{ ids: [B, A], versions: ['5', '3'] }]);
    expect(await screen.findByText('Order saved. Visitors see it now.')).toBeInTheDocument();
  });

  it('keeps the order on screen and explains a conflict', async () => {
    reply = { status: 'conflict', at: 2 };
    render(<FaqOrderEditor scope="general" placeName="Everywhere" items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Move down: Do I need a permit?' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save order' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Your order is still on screen');
    expect(order()[0]).toContain('Can I pay in dollars?');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
  });

  it('says so when a place has no FAQs', () => {
    render(<FaqOrderEditor scope="general" placeName="Everywhere" items={[]} />);
    expect(screen.getByText('No FAQs show here yet.')).toBeInTheDocument();
  });
});
