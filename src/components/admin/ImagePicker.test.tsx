// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ImagePicker, type MediaOption } from './ImagePicker';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

const options: MediaOption[] = [
  { mediaId: 'm1', src: '/m1.jpg', alt: 'Prayer flags above Namche', width: 800, height: 600 },
  { mediaId: 'm2', src: '/m2.jpg', alt: 'Gokyo lake at dawn', width: 800, height: 600 },
];

const hidden = (container: HTMLElement, name: string) =>
  container.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value;

describe('ImagePicker', () => {
  it('picks an image from the library, starting from its stored description', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { container } = render(
      <ImagePicker
        name="hero"
        label="Main photo"
        value={null}
        options={options}
        onChange={onChange}
      />,
    );
    expect(screen.getByText('No image chosen.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Choose image' }));
    await user.type(screen.getByLabelText('Search images'), 'gokyo');
    expect(screen.queryByRole('button', { name: /Prayer flags/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Use image: Gokyo lake at dawn' }));
    expect(onChange).toHaveBeenLastCalledWith({ mediaId: 'm2', alt: 'Gokyo lake at dawn' });
    expect(hidden(container, 'hero.mediaId')).toBe('m2');
    expect(screen.getByLabelText(/Describe the image/)).toHaveValue('Gokyo lake at dawn');
  });

  it('lets the owner change the description and remove the image', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <ImagePicker
        name="hero"
        label="Main photo"
        value={{ mediaId: 'm1', alt: 'Flags' }}
        options={options}
      />,
    );
    const alt = screen.getByLabelText(/Describe the image/);
    await user.clear(alt);
    await user.type(alt, 'Prayer flags in the wind');
    expect(hidden(container, 'hero.alt')).toBe('Prayer flags in the wind');
    await user.click(screen.getByRole('button', { name: 'Remove image' }));
    expect(hidden(container, 'hero.mediaId')).toBe('');
    expect(screen.queryByLabelText(/Describe the image/)).toBeNull();
  });
});
