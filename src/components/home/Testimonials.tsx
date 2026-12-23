import { SectionHeader } from '@/components/ui/SectionHeader';
import type { Dictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { formatMonth } from '@/lib/dates';
import type { HomeTestimonial } from '@/server/public/home';

export type TestimonialsProps = { t: Dictionary; title: string; items: HomeTestimonial[] };

/** What past trekkers said, with their consent, in their own words. A rating only when they gave one. */
export function Testimonials({ t, title, items }: TestimonialsProps) {
  const l = t.home.testimonials;
  return (
    <section
      aria-labelledby="testimonials-title"
      className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-section lg:py-section-lg"
    >
      <SectionHeader id="testimonials-title" title={title} />
      <ul className="mt-6 grid gap-5 sm:mt-8 md:grid-cols-3">
        {items.map((x) => (
          <li key={x.id}>
            <figure className="flex h-full flex-col gap-4 rounded-card border border-stone-200 bg-stone-25 p-5 shadow-soft sm:p-6">
              <blockquote className="text-lg leading-relaxed text-stone-900">
                “{x.quote}”
              </blockquote>
              <figcaption className="mt-auto text-stone-700">
                <span className="block font-semibold text-stone-900">{x.authorName}</span>
                {l.trekked(formatMonth(x.tripMonth), countryName(x.authorCountry))}
                {x.rating !== null ? <span className="block">{l.rating(x.rating)}</span> : null}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
