import { describe, expect, it } from 'vitest';
import { parseSettingsForm, toSettingsFormValues } from './settings-form';

const REGION = '7d0d9a3e-5b7a-4c39-9f0e-2a4f8f1b6c01';

function form(extra: Record<string, string> = {}) {
  const fd = new FormData();
  const base: Record<string, string> = {
    siteName: 'Himalayan Stories',
    tagline: 'Treks with local guides',
    'defaultSeo.title': 'Himalayan Stories',
    'defaultSeo.description':
      'Small-group treks in Nepal with licensed local guides, clear prices and honest advice.',
    'contact.email': 'team@example.com',
    'contact.phone': '+977 (1) 555-0100',
    footerAbout: 'We are a small team in Kathmandu.',
    'footerLinks.0.label': 'About us',
    'footerLinks.0.href': '/about',
    'emergencyNumbers.0.label': 'Tourist police',
    'emergencyNumbers.0.number': '1144',
    'regions.0.id': REGION,
    'regions.0.slug': 'everest',
    'regions.0.name': 'Everest',
    'regions.0.summary': 'High valleys under the highest peaks.',
    notice: '',
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) fd.set(k, v);
  return fd;
}

const carry = { version: 3, navLinks: [{ label: 'Destinations', href: '/destinations' }] };

describe('parseSettingsForm', () => {
  it('reads a valid form: phones without spacing, empty notice as null, rows in order', () => {
    const { result } = parseSettingsForm(form(), carry);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input.version).toBe(3);
    expect(result.input.contact).toEqual({ email: 'team@example.com', phone: '+97715550100' });
    expect(result.input.notice).toBeNull();
    expect(result.input.navLinks).toEqual(carry.navLinks);
    expect(result.input.regions).toEqual([
      expect.objectContaining({ id: REGION, slug: 'everest', position: 0 }),
    ]);
  });

  it.each(['javascript:alert(1)', 'data:text/html,hi', '//evil.example', 'http://plain.example'])(
    'refuses the footer link %s',
    (href) => {
      const { result } = parseSettingsForm(form({ 'footerLinks.0.href': href }), carry);
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.fieldErrors['footerLinks.0.href']).toBeDefined();
    },
  );

  it('refuses social links that are not https', () => {
    for (const url of ['javascript:alert(1)', 'http://facebook.com/us', 'facebook.com/us']) {
      const { result } = parseSettingsForm(form({ 'social.facebook': url }), carry);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.fieldErrors['social.facebook']).toBeDefined();
    }
  });

  it('gives a new region an id, and drops rows left empty', () => {
    const { result } = parseSettingsForm(
      form({
        'regions.1.id': '',
        'regions.1.slug': 'langtang',
        'regions.1.name': 'Langtang',
        'regions.1.summary': '',
        'footerLinks.1.label': '',
        'footerLinks.1.href': '',
      }),
      carry,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input.regions[1]?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.input.regions[1]?.position).toBe(1);
    expect(result.input.footerLinks).toHaveLength(1);
  });

  it('refuses an id it did not give out', () => {
    const { result } = parseSettingsForm(form({ 'regions.0.id': 'not-an-id' }), carry);
    expect(result.ok).toBe(false);
  });

  it('round-trips stored settings through the form values', () => {
    const values = toSettingsFormValues({
      siteName: 'A site',
      tagline: '',
      logo: null,
      defaultSeo: { title: 'A site', description: 'x'.repeat(60), ogImageId: null },
      contact: { phone: '+9771555' },
      social: { x: 'https://example.com/x' },
      navLinks: [],
      footerLinks: [],
      footerAbout: '',
      emergencyNumbers: [],
      regions: [],
      notice: null,
      pageVideos: { guides: { youtubeId: 'gFVL2DdbJgs', title: 'On the trail' } },
    });
    expect(values.pageVideos.guides).toEqual({
      url: 'https://www.youtube.com/watch?v=gFVL2DdbJgs',
      title: 'On the trail',
    });
    expect(values.pageVideos.contact).toEqual({ url: '', title: '' });
    expect(values.contact.phone).toBe('+9771555');
    expect(values.social.x).toBe('https://example.com/x');
    expect(values.social.facebook).toBe('');
    expect(values.notice).toBe('');
  });

  it('stores the id of a pasted YouTube link and leaves empty pages without a video', () => {
    const { result } = parseSettingsForm(
      form({
        'pageVideos.packages.url': 'https://youtu.be/gFVL2DdbJgs?si=x',
        'pageVideos.packages.title': '  The trek in four minutes ',
        'pageVideos.guides.url': '',
        'pageVideos.guides.title': '',
      }),
      carry,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input.pageVideos).toEqual({
      packages: { youtubeId: 'gFVL2DdbJgs', title: 'The trek in four minutes' },
    });
  });

  it('puts a link that is not a YouTube video, or a missing title, on the right field', () => {
    const { result } = parseSettingsForm(
      form({
        'pageVideos.destinations.url': 'https://vimeo.com/123456789',
        'pageVideos.destinations.title': 'A video',
        'pageVideos.contact.url': 'https://youtu.be/gFVL2DdbJgs',
        'pageVideos.contact.title': '',
      }),
      carry,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors['pageVideos.destinations.url']).toBe(
      'Paste a link to a YouTube video.',
    );
    expect(result.fieldErrors['pageVideos.contact.title']).toBeTruthy();
    expect(Object.keys(result.fieldErrors).some((k) => k.endsWith('youtubeId'))).toBe(false);
  });
});
