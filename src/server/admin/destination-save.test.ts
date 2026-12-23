import { describe, expect, it } from 'vitest';
import { emptyDestinationForm, toFormValues } from '@/lib/admin/destination-form';
import { BackendError } from '@/server/api/errors';
import {
  deleteErrorState,
  publicPathsFor,
  saveErrorState,
  statusErrorMessage,
} from './destination-save';

const values = { ...emptyDestinationForm, name: 'My typing', summary: 'Kept as typed' };
const ID = '11111111-1111-4111-8111-111111111111';
const current = {
  id: ID,
  status: 'draft',
  version: 7,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
  publishedAt: null,
  createdBy: null,
  updatedBy: null,
  slug: 'langtang',
  name: 'Their name',
  regionId: ID,
  summary: 's'.repeat(20),
  description: '',
  difficulty: 'easy',
  typicalDays: { min: 7, max: 9 },
  maxAltitudeM: 3870,
  bestSeasons: ['spring'],
  permits: [],
  startPoint: 'Syabrubesi',
  endPoint: 'Kyanjin',
  referenceRouteId: null,
  coverImage: null,
  gallery: [],
  popularity: 0,
  seo: {},
  fromPrice: null,
  packageCount: 0,
  bookingCount: 0,
};

describe('saveErrorState', () => {
  it('keeps the owner’s values on a 409 and says what the other person changed', () => {
    const s = saveErrorState(new BackendError(409, 'version_conflict', { current }), values);
    expect(s).toMatchObject({ status: 'conflict', values, theirsVersion: 7 });
    if (s.status !== 'conflict') return;
    expect(s.theirs).toEqual(toFormValues(current as never));
    expect(s.changed).toContain('name');
  });

  it('puts a taken address on the address field', () => {
    expect(saveErrorState(new BackendError(409, 'slug_taken'), values)).toMatchObject({
      status: 'invalid',
      fieldErrors: { slug: expect.stringContaining('already uses this address') },
    });
  });

  it('maps backend 422 field paths onto the same form names', () => {
    const err = new BackendError(422, 'validation', {
      fields: [
        { path: 'gallery.2.alt', code: 'too_short', message: 'Describe the image' },
        { path: 'coverImage.mediaId', code: 'not_found', message: 'Not found' },
      ],
    });
    expect(saveErrorState(err, values)).toEqual({
      status: 'invalid',
      values,
      fieldErrors: {
        'gallery.2.alt': 'Describe the image',
        'coverImage.mediaId': 'This was deleted or archived meanwhile. Choose another one.',
      },
    });
  });

  it('never shows backend internals for an outage', () => {
    expect(saveErrorState(new BackendError(503, 'server'), values)).toMatchObject({
      status: 'error',
      values,
      message: expect.stringContaining('Your changes are still here'),
    });
  });
});

describe('status and delete errors', () => {
  it('explains blocked archive, dependencies and stale versions', () => {
    expect(statusErrorMessage(new BackendError(409, 'in_use'))).toMatch(/packages/i);
    expect(
      statusErrorMessage(
        new BackendError(422, 'unpublished_dependency', {
          fields: [{ path: 'referenceRouteId', code: 'unpublished_dependency', message: '' }],
        }),
      ),
    ).toMatch(/route/);
    expect(statusErrorMessage(new BackendError(409, 'version_conflict'))).toMatch(/Someone else/);
  });

  it('asks for re-auth when the backend wants it, and offers archive when delete is refused', () => {
    expect(deleteErrorState(new BackendError(403, 'reauth_required'), 1)).toEqual({
      status: 'reauth',
      at: 1,
    });
    expect(deleteErrorState(new BackendError(409, 'in_use'), 1)).toMatchObject({
      message: expect.stringMatching(/Archive it instead/),
    });
  });
});

describe('publicPathsFor', () => {
  it('covers the list, home, sitemap and both old and new addresses', () => {
    expect(publicPathsFor(['old-name', 'new-name', 'new-name'])).toEqual([
      '/',
      '/destinations',
      '/sitemap.xml',
      '/destinations/old-name',
      '/destinations/new-name',
    ]);
  });
});
