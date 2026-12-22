'use client';

import { useRef, useState } from 'react';
import { changeRouteStatus, deleteRoute, saveRoute } from '@/app/admin/(panel)/routes/actions';
import { ContentForm } from '@/components/admin/content/ContentForm';
import { NameSlugFields, SelectField, TextField } from '@/components/admin/content/fields';
import type { PublishPanelProps } from '@/components/admin/content/PublishPanel';
import { CountedInput } from '@/components/admin/CountedInput';
import { FormSection } from '@/components/admin/FormSection';
import { RouteMapLazy } from '@/components/map/RouteMapLazy';
import type { RouteStop } from '@/components/map/RouteMap';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { optionalDecimal } from '@/lib/admin/form-read';
import { fieldId } from '@/lib/admin/field-ids';
import { MAX_DAYS, type RouteFormValues } from '@/lib/admin/route-form';
import { DaysField } from './DaysField';

/** Each day's fields in the order they appear on screen. */
const DAY_ORDER = [
  'title',
  'from',
  'to',
  'description',
  'altitudeM',
  'walkingHours',
  'distanceKm',
  'stay',
  'meals',
  'coords',
] as const;
const DAY_FIELDS = new Set<string>(DAY_ORDER);
const FIELD_ORDER = [
  'name',
  'slug',
  'destinationId',
  'summary',
  'distanceKm',
  'days',
  ...Array.from({ length: MAX_DAYS }, (_, i) => DAY_ORDER.map((f) => `days.${i}.${f}`)).flat(),
];

export type RouteFormProps = {
  id: string | null;
  version: number | null;
  isPublished: boolean;
  initial: RouteFormValues;
  destinations: Array<{ id: string; name: string }>;
  mapTileUrl: string;
  publish?: Pick<PublishPanelProps, 'id' | 'version' | 'status' | 'updatedAt' | 'isDeletable'>;
};

/** Create or edit a route: basics, then the days in order. */
export function RouteForm({
  id,
  version,
  isPublished,
  initial,
  destinations,
  mapTileUrl,
  publish,
}: RouteFormProps) {
  const l = getDictionary('en').admin.routes;
  const f = l.fields;

  const labelFor = (path: string): string | undefined => {
    const day = /^days\.(\d+)\.([a-zA-Z]+)(?:\.(\d))?/.exec(path);
    if (day) {
      const n = Number(day[1]) + 1;
      const field = day[2] ?? '';
      const label =
        field === 'coords'
          ? `${l.day.point}, ${day[3] === '1' ? l.day.lng : l.day.lat}`
          : DAY_FIELDS.has(field)
            ? l.day[field as 'title']
            : undefined;
      return label ? `${l.day.heading(n)}, ${label}` : l.day.heading(n);
    }
    const map: Record<string, string> = {
      name: f.name,
      slug: f.slug,
      destinationId: f.destinationId,
      summary: f.summary,
      distanceKm: f.distanceKm,
      days: l.sections.days.title,
    };
    return map[path];
  };

  return (
    <ContentForm
      formId="route-form"
      id={id}
      version={version}
      initial={initial}
      action={saveRoute}
      copy={l}
      fieldOrder={FIELD_ORDER}
      labelFor={labelFor}
      publish={
        publish
          ? { ...publish, statusAction: changeRouteStatus, deleteAction: deleteRoute }
          : undefined
      }
    >
      {({ values, err, fieldErrors, markEdited }) => (
        <>
          <FormSection title={l.sections.basics.title} description={l.sections.basics.description}>
            <NameSlugFields
              namePath="name"
              nameLabel={f.name}
              nameMaxLength={80}
              slugLabel={f.slug}
              defaultName={values.name}
              defaultSlug={values.slug}
              pathPrefix="/routes/"
              slugHint={f.slugHint}
              isPublished={isPublished}
              nameError={err('name')}
              slugError={err('slug')}
              onEdit={markEdited}
            />
            <SelectField
              path="destinationId"
              label={f.destinationId}
              placeholder={f.chooseDestination}
              defaultValue={values.destinationId}
              options={destinations.map((d) => ({ value: d.id, label: d.name }))}
              error={err('destinationId')}
            />
            <CountedInput
              id={fieldId('summary')}
              name="summary"
              label={f.summary}
              hint={f.summaryHint}
              error={err('summary')}
              defaultValue={values.summary}
              maxLength={300}
              isOptional
              isMultiline
              onEdit={markEdited}
            />
            <TextField
              path="distanceKm"
              label={f.distanceKm}
              defaultValue={values.distanceKm}
              maxLength={6}
              inputMode="decimal"
              isOptional
              error={err('distanceKm')}
            />
          </FormSection>
          <FormSection title={l.sections.days.title} description={l.sections.days.description}>
            <DaysField defaultValue={values.days} errors={fieldErrors} onEdit={markEdited} />
            <RoutePreviewMap mapTileUrl={mapTileUrl} />
          </FormSection>
        </>
      )}
    </ContentForm>
  );
}

/** Draws the map points as they are typed now, on request (the map is heavy on slow phones). */
function RoutePreviewMap({ mapTileUrl }: { mapTileUrl: string }) {
  const t = getDictionary('en');
  const m = t.admin.routes.map;
  const [stops, setStops] = useState<RouteStop[] | null>(null);
  const [skipped, setSkipped] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  function draw() {
    const form = box.current?.closest('form');
    if (!form) return;
    const fd = new FormData(form);
    const rows = [
      ...new Set([...fd.keys()].flatMap((k) => /^days\.(\d+)\.title$/.exec(k)?.[1] ?? [])),
    ]
      .map(Number)
      .sort((a, b) => a - b);
    const next: RouteStop[] = [];
    rows.forEach((row, i) => {
      const lat = optionalDecimal(String(fd.get(`days.${row}.coords.0`) ?? ''));
      const lng = optionalDecimal(String(fd.get(`days.${row}.coords.1`) ?? ''));
      if (lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) return;
      next.push({
        day: i + 1,
        label: `${t.admin.routes.day.heading(i + 1)}: ${String(fd.get(`days.${row}.to`) ?? '')}`,
        coords: [lat, lng],
      });
    });
    setSkipped(rows.length - next.length);
    setStops(next);
  }

  return (
    <div ref={box} className="flex flex-col gap-3">
      <Button
        variant="secondary"
        label={stops ? m.redraw : m.show}
        icon={<Icon name="map" className="size-5" />}
        className="w-fit"
        onClick={draw}
      />
      {stops ? (
        <>
          <p role="status" className="text-sm text-stone-700">
            {stops.length === 0 ? m.none : skipped > 0 ? m.skipped(skipped) : m.drawn(stops.length)}
          </p>
          {stops.length > 0 ? (
            <RouteMapLazy
              label={m.label}
              loadingText={t.destination.route.mapLoading}
              errorText={t.destination.route.mapError}
              tileUrl={mapTileUrl}
              attribution={t.destination.route.mapAttribution}
              stops={stops}
              className="shadow-soft"
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
