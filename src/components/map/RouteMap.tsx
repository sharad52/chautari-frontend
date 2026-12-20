'use client';

import 'leaflet/dist/leaflet.css';
import { latLngBounds } from 'leaflet';
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip } from 'react-leaflet';

export type RouteStop = {
  day: number;
  label: string;
  coords: [number, number];
};

export type RouteMapProps = {
  stops: RouteStop[];
  tileUrl: string;
  attribution: string;
};

/**
 * Leaflet map of a route. Loaded only in the browser (see RouteMapLazy). Not in
 * the keyboard tab order and no scroll-wheel zoom, so it never traps focus or
 * the page scroll; the day-by-day list next to it carries the same information.
 * On touch screens one finger scrolls the page, and two fingers zoom the map.
 */
export function RouteMap({ stops, tileUrl, attribution }: RouteMapProps) {
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const points = stops.map((s) => s.coords);
  // Rest days repeat a place: draw each place once.
  const unique = stops.filter(
    (s, i) =>
      stops.findIndex((o) => o.coords[0] === s.coords[0] && o.coords[1] === s.coords[1]) === i,
  );

  return (
    <MapContainer
      bounds={latLngBounds(points)}
      boundsOptions={{ padding: [32, 32] }}
      scrollWheelZoom={false}
      keyboard={false}
      dragging={!isTouch}
      className="h-full w-full"
    >
      <TileLayer url={tileUrl} attribution={attribution} />
      <Polyline positions={points} className="route-line" />
      {unique.map((s, i) => (
        <CircleMarker
          key={`${s.day}-${s.label}`}
          center={s.coords}
          radius={i === 0 || i === unique.length - 1 ? 8 : 5}
          className={
            i === 0 || i === unique.length - 1 ? 'route-stop route-stop--end' : 'route-stop'
          }
        >
          <Tooltip>{s.label}</Tooltip>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
