// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RichTextField } from './RichTextField';

function setup(error?: string) {
  render(
    <RichTextField
      id="description"
      name="description"
      label="Description"
      defaultValue="Hello world"
      maxLength={500}
      error={error}
    />,
  );
  return screen.getByRole('textbox', { name: 'Description' }) as HTMLTextAreaElement;
}

describe('RichTextField', () => {
  it('makes the selected words bold and shows them bold in the preview', async () => {
    const box = setup();
    box.setSelectionRange(6, 11);
    await userEvent.click(screen.getByRole('button', { name: 'Bold' }));
    expect(box.value).toBe('Hello **world**');
    const preview = screen.getByRole('region', { name: 'How it will look' });
    expect(preview.querySelector('strong')?.textContent).toBe('world');
  });

  it('never renders HTML typed into the box', async () => {
    const box = setup();
    await userEvent.clear(box);
    await userEvent.type(box, '<img src=x onerror=alert(1)>');
    const preview = screen.getByRole('region', { name: 'How it will look' });
    expect(preview.querySelector('img')).toBeNull();
    expect(preview.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('links the error and the counter to the box', () => {
    const box = setup('Links must be https://');
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription(expect.stringContaining('Links must be https://'));
    expect(box).toHaveAccessibleDescription(expect.stringContaining('11 of 500 characters'));
  });
});
