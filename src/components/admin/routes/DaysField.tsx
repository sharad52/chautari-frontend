'use client';

import { useRef, useState } from 'react';
import { AdminField, fieldA11y } from '@/components/admin/AdminField';
import { focusRowControl, RowControl } from '@/components/admin/RowControl';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { emptyDay, MAX_DAYS, type RouteDayValues } from '@/lib/admin/route-form';
import { fieldId } from '@/lib/admin/field-ids';
import { cn } from '@/lib/cn';
import { mealSchema, staySchema } from '@/lib/schemas';

export type DaysFieldProps = {
  defaultValue: RouteDayValues[];
  /** Errors by path, e.g. "days.2.coords.0". */
  errors: Record<string, string>;
  onEdit: () => void;
};

type Item = { key: number; day: RouteDayValues; isNew: boolean };

/**
 * The itinerary, one card per day. Inputs are named by position
 * (`days.N.title`), so after a move the days are posted, and numbered, in
 * the order the owner sees. Typed text moves with its card.
 */
export function DaysField({ defaultValue, errors, onEdit }: DaysFieldProps) {
  const d = getDictionary('en').admin.routes;
  const nextKey = useRef(defaultValue.length);
  const [items, setItems] = useState<Item[]>(() =>
    defaultValue.map((day, key) => ({ key, day, isNew: false })),
  );
  const [announcement, setAnnouncement] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const hasError = (i: number) => Object.keys(errors).some((k) => k.startsWith(`days.${i}.`));

  function change(next: Item[]) {
    setItems(next);
    onEdit();
  }

  function move(from: number, to: number, control: 'up' | 'down') {
    const next = [...items];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    change(next);
    setAnnouncement(d.day.moved(to + 1, next.length));
    focusRowControl(list.current, item.key, control);
  }

  function remove(index: number) {
    change(items.filter((_, i) => i !== index));
    setAnnouncement(d.day.removed);
    requestAnimationFrame(() => {
      const buttons = list.current?.querySelectorAll<HTMLButtonElement>('[data-control="remove"]');
      buttons?.[Math.max(0, index - 1)]?.focus();
    });
  }

  function add() {
    const key = nextKey.current++;
    change([...items, { key, day: emptyDay(), isNew: true }]);
    requestAnimationFrame(() =>
      document.getElementById(fieldId(`days.${items.length}.title`))?.focus(),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {errors.days ? (
        <p id={fieldId('days')} tabIndex={-1} className="font-semibold text-brick-700">
          {errors.days}
        </p>
      ) : null}
      <ol ref={list} className="flex flex-col gap-4">
        {items.map((item, i) => (
          <li
            key={item.key}
            data-key={item.key}
            className="rounded-card border border-stone-200 bg-stone-25 p-4 shadow-soft"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-stone-900">
                {d.day.heading(i + 1)}
                {item.day.title ? (
                  <span className="font-sans text-base font-normal text-stone-700">
                    {' '}
                    · {item.day.title}
                  </span>
                ) : null}
              </h3>
              <div className="flex gap-1">
                <RowControl
                  icon="arrowUp"
                  label={d.day.up(i + 1)}
                  kind="up"
                  isDisabled={i === 0}
                  onClick={() => move(i, i - 1, 'up')}
                />
                <RowControl
                  icon="arrowDown"
                  label={d.day.down(i + 1)}
                  kind="down"
                  isDisabled={i === items.length - 1}
                  onClick={() => move(i, i + 1, 'down')}
                />
                <RowControl
                  icon="trash"
                  label={d.day.remove(i + 1)}
                  kind="remove"
                  isDisabled={items.length === 1}
                  onClick={() => remove(i)}
                />
              </div>
            </div>
            <DayFields
              index={i}
              day={item.day}
              errors={errors}
              className={cn('mt-3', hasError(i) && 'rounded-control')}
            />
          </li>
        ))}
      </ol>
      {items.length < MAX_DAYS ? (
        <Button
          variant="secondary"
          label={d.day.add}
          icon={<Icon name="plus" className="size-5" />}
          className="w-fit"
          onClick={add}
        />
      ) : (
        <p className="text-stone-700">{d.day.full}</p>
      )}
    </div>
  );
}

function DayFields({
  index,
  day,
  errors,
  className,
}: {
  index: number;
  day: RouteDayValues;
  errors: Record<string, string>;
  className?: string;
}) {
  const t = getDictionary('en').admin.routes;
  const f = t.day;
  const p = (field: string) => `days.${index}.${field}`;
  const text = (
    field: keyof RouteDayValues,
    label: string,
    opts: {
      maxLength: number;
      inputMode?: 'decimal' | 'numeric';
      hint?: string;
      isOptional?: boolean;
    },
  ) => {
    const path = p(field);
    const id = fieldId(path);
    return (
      <AdminField
        id={id}
        label={label}
        hint={opts.hint}
        error={errors[path]}
        isOptional={opts.isOptional}
      >
        <input
          name={path}
          defaultValue={String(day[field])}
          maxLength={opts.maxLength}
          inputMode={opts.inputMode}
          autoComplete="off"
          {...fieldA11y(id, { hint: opts.hint, error: errors[path] })}
          className={controlStyles}
        />
      </AdminField>
    );
  };
  const pointError = errors[p('coords.0')] ?? errors[p('coords.1')] ?? errors[p('coords')];
  const pointId = fieldId(p('coords'));
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2', className)}>
      {text('title', f.title, { maxLength: 80 })}
      <div className="grid grid-cols-2 gap-3">
        {text('from', f.from, { maxLength: 80 })}
        {text('to', f.to, { maxLength: 80 })}
      </div>
      <AdminField
        id={fieldId(p('description'))}
        label={f.description}
        error={errors[p('description')]}
        isOptional
        className="sm:col-span-2"
      >
        <textarea
          name={p('description')}
          defaultValue={day.description}
          rows={3}
          maxLength={2000}
          {...fieldA11y(fieldId(p('description')), { error: errors[p('description')] })}
          className={cn(controlStyles, 'leading-relaxed')}
        />
      </AdminField>
      {text('altitudeM', f.altitudeM, { maxLength: 4, inputMode: 'numeric' })}
      <div className="grid grid-cols-2 gap-3">
        {text('walkingHours', f.walkingHours, {
          maxLength: 4,
          inputMode: 'decimal',
          hint: f.walkingHoursHint,
          isOptional: true,
        })}
        {text('distanceKm', f.distanceKm, { maxLength: 5, inputMode: 'decimal', isOptional: true })}
      </div>
      <AdminField id={fieldId(p('stay'))} label={f.stay} error={errors[p('stay')]}>
        <select
          name={p('stay')}
          defaultValue={day.stay}
          {...fieldA11y(fieldId(p('stay')), { error: errors[p('stay')] })}
          className={controlStyles}
        >
          {staySchema.options.map((s) => (
            <option key={s} value={s}>
              {t.stays[s]}
            </option>
          ))}
        </select>
      </AdminField>
      <AdminField
        id={fieldId(p('meals'))}
        label={f.meals}
        error={errors[p('meals')]}
        isOptional
        isGroup
      >
        <div className="flex flex-wrap gap-x-5">
          {mealSchema.options.map((m) => (
            <label key={m} className="flex min-h-11 items-center gap-2.5 text-stone-900">
              <input
                type="checkbox"
                name={p('meals')}
                value={m}
                defaultChecked={day.meals.includes(m)}
                className="size-5 accent-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
              />
              {t.meals[m]}
            </label>
          ))}
        </div>
      </AdminField>
      <AdminField
        id={pointId}
        label={f.point}
        hint={f.pointHint}
        error={pointError}
        isGroup
        className="sm:col-span-2"
      >
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          {(['lat', 'lng'] as const).map((k, n) => {
            const path = p(`coords.${n}`);
            return (
              <div key={k} className="flex flex-col gap-1.5">
                <label htmlFor={fieldId(path)} className="text-sm font-semibold text-stone-900">
                  {k === 'lat' ? f.lat : f.lng}
                </label>
                <input
                  id={fieldId(path)}
                  name={path}
                  defaultValue={day[k]}
                  inputMode="decimal"
                  maxLength={12}
                  autoComplete="off"
                  aria-invalid={errors[path] ? true : undefined}
                  aria-describedby={[`${pointId}-hint`, pointError ? `${pointId}-error` : null]
                    .filter(Boolean)
                    .join(' ')}
                  className={controlStyles}
                />
              </div>
            );
          })}
        </div>
      </AdminField>
    </div>
  );
}
