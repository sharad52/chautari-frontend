import { getDictionary } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import type { Money } from '@/types/domain';
import type { ContactValues } from './ContactStep';

type ChangeableStep = 'departure' | 'people' | 'contact';

export type ReviewStepProps = {
  packageTitle: string;
  departureDate: string;
  people: number;
  contact: ContactValues;
  total: Money;
  onChange: (step: ChangeableStep) => void;
};

const changeButton =
  '-my-2 min-h-11 rounded-control px-2 font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

/** Everything in one place before the booking is sent, each part with a "Change" button. */
export function ReviewStep({
  packageTitle,
  departureDate,
  people,
  contact,
  total,
  onChange,
}: ReviewStepProps) {
  const t = getDictionary('en');
  const r = t.booking.review;
  const rows: Array<{
    label: string;
    value: React.ReactNode;
    step?: ChangeableStep;
  }> = [
    { label: r.package, value: packageTitle },
    {
      label: r.date,
      value: <time dateTime={departureDate}>{formatDate(departureDate)}</time>,
      step: 'departure',
    },
    { label: r.people, value: people, step: 'people' },
    {
      label: r.contact,
      value: (
        <>
          {contact.name}
          <br />
          {contact.email}, {contact.phone}
          <br />
          {contact.nationality}
          {contact.note ? (
            <>
              <br />
              <span className="font-normal text-stone-700">{contact.note}</span>
            </>
          ) : null}
        </>
      ),
      step: 'contact',
    },
  ];

  return (
    <div>
      <p className="text-stone-700">{r.lead}</p>
      <dl className="mt-4 divide-y divide-stone-200 rounded-card border border-stone-200 bg-stone-100">
        {rows.map((row) => (
          <div key={row.label} className="flex flex-wrap items-start gap-x-4 gap-y-1 p-4">
            <dt className="w-full text-stone-700 sm:w-40">{row.label}</dt>
            <dd className="min-w-0 flex-1 font-semibold wrap-anywhere">{row.value}</dd>
            {row.step ? (
              <dd>
                <button
                  type="button"
                  className={changeButton}
                  onClick={() => onChange(row.step!)}
                  aria-label={`${r.change}: ${row.label}`}
                >
                  {r.change}
                </button>
              </dd>
            ) : null}
          </div>
        ))}
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 p-4">
          <dt className="w-full text-stone-700 sm:w-40">{r.total}</dt>
          <dd className="rounded-control bg-marigold-100 px-2 py-1 text-2xl font-semibold tabular-nums">
            {formatMoney(total)}
          </dd>
        </div>
      </dl>
    </div>
  );
}
