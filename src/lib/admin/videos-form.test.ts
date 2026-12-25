import { describe, expect, it } from 'vitest';
import { parseVideosForm, toVideosFormValues } from './videos-form';

const ID = 'gFVL2DdbJgs';

function form(entries: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
}

describe('toVideosFormValues', () => {
  it('shows a stored video as a link and every other page as empty', () => {
    const values = toVideosFormValues({ guides: { youtubeId: ID, title: 'On the trail' } });
    expect(values.guides).toEqual({
      url: `https://www.youtube.com/watch?v=${ID}`,
      title: 'On the trail',
    });
    expect(values.contact).toEqual({ url: '', title: '' });
    expect(Object.keys(values)).toEqual([
      'destinations',
      'packages',
      'whenToGo',
      'guides',
      'contact',
    ]);
  });
});

describe('parseVideosForm', () => {
  it('stores the id of a pasted link and leaves empty pages without a video', () => {
    const { result } = parseVideosForm(
      form({
        'packages.url': `https://youtu.be/${ID}?si=x`,
        'packages.title': '  The trek in four minutes ',
        'guides.url': '',
        'guides.title': '',
      }),
    );
    expect(result).toEqual({
      ok: true,
      pageVideos: { packages: { youtubeId: ID, title: 'The trek in four minutes' } },
    });
  });

  it('saves no videos when every field is empty', () => {
    expect(parseVideosForm(form({})).result).toEqual({ ok: true, pageVideos: {} });
  });

  it('puts a link that is not a YouTube video, or a missing title, on the right field', () => {
    const { result, values } = parseVideosForm(
      form({
        'destinations.url': 'https://vimeo.com/123456789',
        'destinations.title': 'A video',
        'contact.url': `https://youtu.be/${ID}`,
        'contact.title': '',
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors['destinations.url']).toBe('Paste a link to a YouTube video.');
    expect(result.fieldErrors['contact.title']).toBeTruthy();
    expect(Object.keys(result.fieldErrors).some((k) => k.endsWith('youtubeId'))).toBe(false);
    // What was typed comes back, so nothing has to be typed again.
    expect(values.destinations.url).toBe('https://vimeo.com/123456789');
  });

  it('refuses a title without a link', () => {
    const { result } = parseVideosForm(form({ 'whenToGo.title': 'Autumn on the trail' }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors['whenToGo.url']).toBe('Paste a link to a YouTube video.');
  });
});
