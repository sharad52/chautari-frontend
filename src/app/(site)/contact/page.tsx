import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageForm } from '@/components/contact/MessageForm';
import { SocialLinks } from '@/components/contact/SocialLinks';
import { PageHeader } from '@/components/layout/PageHeader';
import { BookingBar } from '@/components/packages/BookingBar';
import { PackageCard } from '@/components/packages/PackageCard';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Card } from '@/components/ui/Card';
import { cardLinkStyles, linkCardStyles } from '@/components/ui/cardStyles';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { getDictionary } from '@/i18n';
import { getApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { mailHref, telHref, whatsappHref } from '@/lib/contact-links';
import type { PublicSettingsDto } from '@/lib/site-settings';
import { getSiteSettings } from '@/server/public/settings';

const t = getDictionary('en');
const l = t.contact;

// The next trip depends on today's date in Nepal: rebuild at most hourly.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: l.metaTitle,
  description: l.metaDescription,
  alternates: { canonical: '/contact' },
};

const textLink =
  'inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline underline-offset-4 wrap-anywhere hover:text-pipal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

type Channel = { icon: IconName; label: string; value: string; href: string };

/** WhatsApp, phone and email, leaving out any that is not set. */
function getChannels({ whatsapp, phone, email }: PublicSettingsDto['contact']): Channel[] {
  const channels: Channel[] = [];
  if (whatsapp) {
    const href = whatsappHref(whatsapp);
    channels.push({ icon: 'whatsapp', label: l.channels.whatsapp, value: whatsapp, href });
  }
  if (phone) {
    channels.push({ icon: 'phone', label: l.channels.phone, value: phone, href: telHref(phone) });
  }
  if (email) {
    channels.push({ icon: 'mail', label: l.channels.email, value: email, href: mailHref(email) });
  }
  return channels;
}

export default async function ContactPage() {
  const api = getApi();
  const [destinations, guides, packages, settings] = await Promise.all([
    api.listDestinations(),
    api.listGuides(),
    api.listPackages(),
    getSiteSettings(),
  ]);
  const c = { ...settings.contact, social: settings.social, isSample: settings.isSample };
  const channels = getChannels(settings.contact);
  // Packages come soonest first.
  const bookable = packages.filter((p) => p.nextDeparture !== null);
  const nextTrip = bookable[0];
  const place = destinations.find((d) => d.id === nextTrip?.destinationId);

  const finds: Array<{ icon: IconName; href: string; title: string; body: string }> = [
    { icon: 'route', href: '/destinations', ...l.find.routes(destinations.length) },
    { icon: 'users', href: '/guides', ...l.find.guides(guides.length) },
    { icon: 'tag', href: '/packages', ...l.find.prices(bookable.length) },
    { icon: 'ticket', href: '/bookings/lookup', ...l.find.booking },
  ];

  return (
    <>
      {/* This box ends where the next trip begins, and the booking bar with it. */}
      <div>
        <PageHeader
          title={l.title}
          lead={l.lead}
          breadcrumbs={{
            label: t.breadcrumbs.label,
            items: [{ label: t.breadcrumbs.home, href: '/' }, { label: l.title }],
          }}
        >
          <div className="max-w-3xl">
            {channels.length > 0 ? (
              <ul
                aria-label={l.channels.title}
                className="mt-4 grid auto-cols-fr grid-flow-col gap-2 sm:mt-6 sm:gap-3"
              >
                {channels.map((ch) => (
                  <li key={ch.icon}>
                    <a
                      href={ch.href}
                      className="flex h-full flex-col items-center justify-center gap-1 rounded-card border border-pipal-700 bg-stone-25 px-2 py-3 text-center text-pipal-800 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors"
                    >
                      <Icon name={ch.icon} className="size-6" />
                      <span className="font-semibold">{ch.label}</span>
                      <span className="text-sm text-stone-700 max-sm:sr-only">{ch.value}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}

            {c.social.length > 0 ? (
              <section aria-labelledby="social-title" className="mt-4 sm:mt-6">
                <h2 id="social-title" className="font-semibold">
                  {t.social.title}
                </h2>
                <SocialLinks t={t} links={c.social} className="mt-2" />
              </section>
            ) : null}

            {c.isSample ? (
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-700">
                <SampleDataBadge label={t.badges.sampleData} />
                <p>{l.sampleNote}</p>
              </div>
            ) : null}
          </div>
        </PageHeader>

        <section
          aria-labelledby="find-title"
          className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-section"
        >
          <SectionHeader id="find-title" title={l.find.title} />
          <ul className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-6 lg:grid-cols-4">
            {finds.map((f) => (
              <li key={f.href}>
                <article className={cn(linkCardStyles, 'h-full p-4 sm:p-card')}>
                  <Icon name={f.icon} className="size-6 text-pipal-700" />
                  <h3 className="mt-2 font-display text-xl leading-tight font-semibold sm:text-2xl">
                    <Link href={f.href} className={cardLinkStyles}>
                      {f.title}
                    </Link>
                  </h3>
                  <p className="mt-1.5 text-stone-700">{f.body}</p>
                </article>
              </li>
            ))}
          </ul>
        </section>

        <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 pb-12 sm:px-6 sm:pb-section lg:grid-cols-[1fr_22rem]">
          {c.email || c.whatsapp ? (
            <section aria-labelledby="write-title" className="min-w-0">
              <Card padding={4} className="sm:p-8">
                <h2 id="write-title" className="font-display text-3xl font-semibold">
                  {l.form.title}
                </h2>
                <p className="mt-2 text-stone-700">{l.form.lead}</p>
                <ul className="mt-2 grid gap-1.5">
                  {l.form.tips.map((tip) => (
                    <li key={tip} className="flex gap-2">
                      <Icon name="check" className="mt-0.5 text-pipal-700" />
                      {tip}
                    </li>
                  ))}
                </ul>
                <MessageForm
                  email={c.email}
                  whatsapp={c.whatsapp}
                  treks={destinations.map((d) => d.name)}
                  className="mt-5 border-t border-stone-200 pt-5"
                />
              </Card>
            </section>
          ) : null}

          <div className="grid min-w-0 gap-6 md:grid-cols-2 lg:grid-cols-1">
            <section aria-labelledby="details-title">
              <Card className="h-full">
                <h2 id="details-title" className="font-display text-2xl font-semibold">
                  {l.details.title}
                </h2>
                <dl className="mt-3 grid gap-3">
                  {channels.map((ch) => (
                    <div key={ch.icon}>
                      <dt className="text-sm text-stone-700">{ch.label}</dt>
                      <dd>
                        <a href={ch.href} className={textLink}>
                          {ch.value}
                        </a>
                      </dd>
                    </div>
                  ))}
                  {c.address ? (
                    <div>
                      <dt className="text-sm text-stone-700">{l.details.address}</dt>
                      <dd className="mt-0.5 font-semibold">{c.address}</dd>
                    </div>
                  ) : null}
                  {c.hours ? (
                    <div>
                      <dt className="text-sm text-stone-700">{l.details.hours}</dt>
                      <dd className="mt-0.5 font-semibold">{c.hours}</dd>
                    </div>
                  ) : null}
                </dl>
              </Card>
            </section>

            <section aria-labelledby="urgent-title">
              <Card className="h-full">
                <h2 id="urgent-title" className="font-display text-2xl font-semibold">
                  {l.urgent.title}
                </h2>
                <p className="mt-2 text-stone-700">{l.urgent.body}</p>
                <ul className="mt-3 grid gap-2">
                  {settings.emergencyNumbers.map((n) => (
                    <li key={n.number}>
                      <a
                        href={telHref(n.number)}
                        className="flex min-h-12 items-center justify-between gap-3 rounded-control border border-stone-500 px-4 py-2 hover:border-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Icon name="phone" className="text-pipal-700" />
                          {n.label}
                        </span>
                        <span className="text-lg font-semibold text-pipal-800 tabular-nums">
                          {n.number}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          </div>
        </div>

        {nextTrip ? (
          <BookingBar
            label={t.home.bar.label}
            price={
              <PriceTag
                price={nextTrip.pricePerPerson}
                prefix={t.home.bar.prefix}
                suffix={t.price.perPerson}
                emptyLabel={t.price.noPackages}
                tone="plain"
              />
            }
          >
            <ButtonLink href="#next-trip" label={t.home.bar.book} className="shrink-0" />
          </BookingBar>
        ) : null}
      </div>

      {nextTrip ? (
        <section
          id="next-trip"
          aria-labelledby="next-trip-title"
          className="-scroll-mt-4 border-t border-stone-200 bg-stone-100 py-12 sm:py-section"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionHeader
              id="next-trip-title"
              title={l.nextTripTitle}
              action={
                <Link href="/packages" className={textLink}>
                  {t.home.packages.seeAll}
                </Link>
              }
            />
            <PackageCard
              pkg={nextTrip}
              t={t}
              hasBooking
              route={
                place
                  ? {
                      name: place.name,
                      ends: t.destination.startEnd(place.startPoint, place.endPoint),
                    }
                  : undefined
              }
              className="mt-6 sm:mt-8"
            />
          </div>
        </section>
      ) : null}
    </>
  );
}
