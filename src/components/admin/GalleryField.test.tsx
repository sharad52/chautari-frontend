// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GalleryField } from './GalleryField';

const A = { mediaId: 'a', alt: 'First photo' };
const B = { mediaId: 'b', alt: 'Second photo' };
const options = [A, B].map((x) => ({ ...x, src: `/${x.mediaId}.jpg`, width: 4, height: 3 }));
const hiddenIds = (c: HTMLElement) =>
  [...c.querySelectorAll<HTMLInputElement>('input[type=hidden]')].map(
    (i) => `${i.name}=${i.value}`,
  );

function setup(errors: Record<string, string> = {}) {
  const onEdit = vi.fn();
  const view = render(
    <GalleryField
      name="gallery"
      label="More photos"
      defaultValue={[A, B]}
      options={options}
      max={20}
      errors={errors}
      onEdit={onEdit}
    />,
  );
  return { ...view, onEdit };
}

describe('GalleryField', () => {
  it('moves a photo down, keeps focus on it and says where it went', async () => {
    const { container, onEdit } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Move photo 1 down' }));
    expect(hiddenIds(container)).toEqual(['gallery.0.mediaId=b', 'gallery.1.mediaId=a']);
    expect(screen.getByText('Moved. Now photo 2 of 2.')).toHaveAttribute('role', 'status');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Move photo 2 up' }));
    expect(onEdit).toHaveBeenCalled();
  });

  it('cannot move the first photo up or the last one down', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Move photo 1 up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move photo 2 down' })).toBeDisabled();
  });

  it('removes a photo and renumbers the rest', async () => {
    const { container } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Remove photo 1' }));
    expect(hiddenIds(container)).toEqual(['gallery.0.mediaId=b']);
    expect(screen.getByText('Photo 1 of 1')).toBeInTheDocument();
  });

  it('shows a description error on the right photo', () => {
    setup({ 'gallery.1.alt': 'Describe the image in a few words' });
    const second = screen.getAllByRole('listitem')[1] as HTMLElement;
    expect(
      within(second).getByRole('textbox', { name: 'Describe photo 2' }),
    ).toHaveAccessibleDescription('Describe the image in a few words');
  });
});
