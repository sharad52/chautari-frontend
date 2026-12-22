import { describe, expect, it } from 'vitest';
import { emptyDay, parseRouteForm, toRouteFormValues } from './route-form';

const DEST = '22222222-2222-4222-8222-222222222222';
const day = (n: number, over: Record<string, string> = {}) => ({
  [`days.${n}.title`]: `Day title ${n}`,
  [`days.${n}.description`]: '',
  [`days.${n}.from`]: 'Lukla',
  [`days.${n}.to`]: 'Phakding',
  [`days.${n}.altitudeM`]: '2610',
  [`days.${n}.walkingHours`]: '3.5',
  [`days.${n}.distanceKm`]: '',
  [`days.${n}.stay`]: 'teahouse',
  [`days.${n}.coords.0`]: '27.7',
  [`days.${n}.coords.1`]: '86.7',
  ...over,
});
function form(fields: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
}
const base = {
  name: 'Everest Base Camp route',
  slug: '',
  destinationId: DEST,
  summary: '',
  distanceKm: '',
};

describe('parseRouteForm', () => {
  it('numbers the days in the order posted, whatever their row numbers', () => {
    const { result } = parseRouteForm(
      form({ ...base, ...day(7), ...day(2, { [`days.2.title`]: 'First' }) }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.input.days.map((d) => [d.day, d.title])).toEqual([
      [1, 'First'],
      [2, 'Day title 7'],
    ]);
    expect(result.input.slug).toBe('everest-base-camp-route');
  });

  it('reads meals, half hours and an empty distance', () => {
    const { result } = parseRouteForm(
      form({ ...base, ...day(0), 'days.0.meals': ['breakfast', 'dinner'] }),
    );
    expect(result.ok && result.input.days[0]).toMatchObject({
      meals: ['breakfast', 'dinner'],
      walkingHours: 3.5,
      distanceKm: null,
      coords: [27.7, 86.7],
    });
  });

  it('reports a bad map point and quarter hours on the field the owner sees', () => {
    const { result } = parseRouteForm(
      form({
        ...base,
        ...day(0),
        ...day(1, { 'days.1.coords.0': '', 'days.1.walkingHours': '2.25' }),
      }),
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors['days.1.coords.0']).toBe('This is needed.');
    expect(result.fieldErrors['days.1.walkingHours']).toMatch(/half hours/);
  });

  it('refuses a route without days and more than 60 days', () => {
    const none = parseRouteForm(form(base)).result;
    expect(none.ok || none.fieldErrors.days).toBeTruthy();
    const many: Record<string, string> = {};
    for (let i = 0; i < 61; i++) Object.assign(many, day(i));
    const over = parseRouteForm(form({ ...base, ...many })).result;
    expect(over.ok).toBe(false);
  });

  it('shows stored values back as text, and a new day starts empty', () => {
    const v = toRouteFormValues({
      name: 'R',
      slug: 'r',
      destinationId: DEST,
      summary: '',
      distanceKm: null,
      days: [
        {
          day: 1,
          title: 'T',
          description: '',
          from: 'A',
          to: 'B',
          altitudeM: 3000,
          walkingHours: null,
          distanceKm: 12.5,
          stay: 'lodge',
          meals: [],
          coords: [28, 84],
        },
      ],
    });
    expect(v.days[0]).toMatchObject({
      altitudeM: '3000',
      walkingHours: '',
      distanceKm: '12.5',
      lat: '28',
      lng: '84',
    });
    expect(emptyDay().stay).toBe('teahouse');
  });
});
