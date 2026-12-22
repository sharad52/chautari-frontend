// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SlugField } from './SlugField';

const props = { id: 'f-slug', name: 'slug', label: 'Web address', pathPrefix: '/destinations/' };

describe('SlugField', () => {
  it('follows the name until edited, and can follow it again', async () => {
    const { rerender } = render(
      <SlugField {...props} sourceName="Mardi Himal" defaultValue="" isPublished={false} />,
    );
    const box = screen.getByRole('textbox', { name: 'Web address' });
    expect(box).toHaveValue('mardi-himal');
    expect(box).toHaveAccessibleDescription('The page will be at /destinations/mardi-himal');
    await userEvent.clear(box);
    await userEvent.type(box, 'mardi');
    rerender(
      <SlugField {...props} sourceName="Mardi Himal Trek" defaultValue="" isPublished={false} />,
    );
    expect(box).toHaveValue('mardi');
    await userEvent.click(screen.getByRole('button', { name: 'Make it from the name again' }));
    expect(box).toHaveValue('mardi-himal-trek');
  });

  it('warns before a published address changes', async () => {
    render(
      <SlugField {...props} sourceName="Langtang" defaultValue="langtang-valley" isPublished />,
    );
    expect(screen.queryByText(/breaks links/)).toBeNull();
    await userEvent.type(screen.getByRole('textbox', { name: 'Web address' }), '-trek');
    expect(screen.getByRole('textbox', { name: 'Web address' })).toHaveAccessibleDescription(
      expect.stringContaining('breaks links'),
    );
  });
});
