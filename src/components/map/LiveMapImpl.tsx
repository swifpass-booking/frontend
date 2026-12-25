'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { getLiveFlights, getTracking, type LiveFlight, type Tracking, type TripStatus } from '@/api/rest';
import { locate } from '@/lib/geolocate';
import { Button } from '@/components/ui/button';

const POLL_MS = 5000;

const dot = (color: string, size = 14) =>
  L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>`,
  });

// Filled silhouettes (Material Icons, Apache 2.0). The plane points north so it can turn to its heading; bus and train stay upright.
const SYMBOL = {
  air: 'M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z',
  bus: 'M4 16c0 .88.39 1.67 1 2.22V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm1.5-6H6V6h12v5z',
  rail: 'M12 2c-4 0-8 .5-8 4v9.5A3.5 3.5 0 0 0 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19a3.5 3.5 0 0 0 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z',
};

const symbol = (mode: keyof typeof SYMBOL, size: number, fill: string, heading: number | null) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" style="display:block;transform:rotate(${mode === 'air' ? (heading ?? 0) : 0}deg)"><path d="${SYMBOL[mode]}"/></svg>`;

const vehicleIcon = (mode: Tracking['mode'], heading: number | null) =>
  L.divIcon({
    className: '',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `<span style="display:grid;place-items:center;width:34px;height:34px;box-sizing:border-box;border-radius:50%;background:#0857d8;border:3px solid #fff;box-shadow:0 0 0 6px rgba(8,87,216,.25),0 2px 6px rgba(0,0,0,.4)">${symbol(mode === 'bus' || mode === 'rail' ? mode : 'air', 18, '#fff', heading)}</span>`,
  });

/** Other aircraft in the sky: a bare amber plane pointing where it flies, as on Flightradar. */
const aircraftIcon = (heading: number | null) =>
  L.divIcon({
    className: '',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<span style="display:block;filter:drop-shadow(0 0 1px #000) drop-shadow(0 1px 2px rgba(0,0,0,.4))">${symbol('air', 24, '#fbbf24', heading)}</span>`,
  });

const STATUS_LABEL: Record<Tracking['status'], string> = {
  not_started: 'Not departed yet',
  en_route: 'On the way',
  arrived: 'Arrived',
};

function eta(min: number | null): string {
  if (min == null) return '—';
  if (min < 1) return 'now';
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

interface LiveMapProps {
  occurrenceId: string;
  height?: number;
  /** Take the parent's height instead of a fixed one. */
  fill?: boolean;
  onClose?: () => void;
}

/** Live position of a bus/train/flight on an OpenStreetMap map, refreshed every few seconds. */
export default function LiveMap({ occurrenceId, height = 320, fill = false, onClose }: LiveMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layers = useRef<{ vehicle?: L.Marker; done?: L.Polyline; todo?: L.Polyline }>({});
  const fitted = useRef(false);
  const [data, setData] = useState<Tracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meNote, setMeNote] = useState('');
  const [status, setStatus] = useState<TripStatus | null>(null);
  const [showFlights, setShowFlights] = useState(false);
  const [flightCount, setFlightCount] = useState<number | null>(null);
  const flightLayer = useRef<L.LayerGroup | null>(null);
  const meMarker = useRef<L.Marker | null>(null);

  /** Drops a "you" dot on this map and widens the view to hold both you and the vehicle. */
  function showMe() {
    setMeNote('Finding you…');
    locate(
      (p) => {
        const m = map.current;
        if (!m) return;
        meMarker.current?.remove();
        meMarker.current = L.marker(p, { icon: dot('#7c3aed', 16) }).addTo(m).bindTooltip('You', { permanent: true, direction: 'top', offset: [0, -8] });
        m.fitBounds(L.latLngBounds([p, ...(data ? [[data.position.lat, data.position.lng] as L.LatLngTuple] : [])]).pad(0.3), { maxZoom: 14 });
        setMeNote('');
      },
      setMeNote,
    );
  }

  useEffect(() => {
    if (!el.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView([28.0, 84.5], 7);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    map.current = m;
    // Leaflet only redraws on window resizes: a box that grows with the layout has to tell it.
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(el.current);
    return () => {
      resize.disconnect();
      m.remove();
      map.current = null;
      layers.current = {};
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getTracking(occurrenceId)
        .then((d) => {
          if (cancelled) return;
          setData(d);
          setError(null);
        })
        .catch((e: Error) => !cancelled && setError(e.message));
    load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [occurrenceId]);

  // Push updates: the server sends a status frame (delay, weather, alerts) whenever it changes; the browser reconnects by itself.
  useEffect(() => {
    const es = new EventSource(`/v1/occurrences/${encodeURIComponent(occurrenceId)}/stream`);
    es.addEventListener('status', (e) => setStatus(JSON.parse((e as MessageEvent).data)));
    es.addEventListener('end', () => es.close());
    return () => es.close();
  }, [occurrenceId]);

  // Real aircraft over Nepal (ADS-B), refreshed while the toggle is on.
  useEffect(() => {
    const m = map.current;
    if (!m || !showFlights) {
      flightLayer.current?.remove();
      flightLayer.current = null;
      return;
    }
    const group = (flightLayer.current = L.layerGroup().addTo(m));
    let cancelled = false;
    const load = () =>
      getLiveFlights()
        .then((r) => {
          if (cancelled) return;
          group.clearLayers();
          setFlightCount(r.available ? r.flights.length : null);
          r.flights.filter((f: LiveFlight) => !f.onGround).forEach((f) =>
            L.marker([f.lat, f.lng], { icon: aircraftIcon(f.heading) }).bindTooltip(`${f.callsign ?? f.icao24}${f.altitudeM ? ` · ${Math.round(f.altitudeM)} m` : ''}${f.speedKmh ? ` · ${f.speedKmh} km/h` : ''}`).addTo(group),
          );
        })
        .catch(() => !cancelled && setFlightCount(null));
    load();
    const id = window.setInterval(load, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      group.remove();
    };
  }, [showFlights]);

  useEffect(() => {
    const m = map.current;
    if (!m || !data) return;
    const o: L.LatLngTuple = [data.origin.lat, data.origin.lng];
    const d: L.LatLngTuple = [data.destination.lat, data.destination.lng];
    const p: L.LatLngTuple = [data.position.lat, data.position.lng];

    if (!fitted.current) {
      L.marker(o, { icon: dot('#16a34a') }).addTo(m).bindTooltip(data.origin.city, { permanent: true, direction: 'top', offset: [0, -8] });
      L.marker(d, { icon: dot('#dc2626') }).addTo(m).bindTooltip(data.destination.city, { permanent: true, direction: 'top', offset: [0, -8] });
      m.fitBounds(L.latLngBounds(data.route).pad(0.15));
      fitted.current = true;
    }
    layers.current.todo?.remove();
    layers.current.done?.remove();
    // Route vertices are evenly spaced by distance, so progress maps straight onto an index.
    const idx = Math.min(data.route.length - 1, Math.max(0, Math.round(data.progress * (data.route.length - 1))));
    const done: L.LatLngTuple[] = [...data.route.slice(0, idx + 1), p];
    const todo: L.LatLngTuple[] = [p, ...data.route.slice(idx + 1)];
    layers.current.todo = L.polyline(todo, { color: '#94a3b8', weight: 4, dashArray: data.routeSource === 'road' ? undefined : '8 8' }).addTo(m);
    layers.current.done = L.polyline(done, { color: '#0857d8', weight: 5 }).addTo(m);
    if (layers.current.vehicle) {
      layers.current.vehicle.setLatLng(p).setIcon(vehicleIcon(data.mode, data.position.heading));
    } else {
      layers.current.vehicle = L.marker(p, { icon: vehicleIcon(data.mode, data.position.heading), zIndexOffset: 1000 }).addTo(m);
    }
  }, [data]);

  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card ${fill ? 'flex h-full flex-col' : ''}`}>
      <div className="flex items-center gap-2 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-navy-950">{data?.title ?? 'Live location'}</p>
          <p className="text-xs text-slate-500">
            {data ? `${STATUS_LABEL[data.status]} · ${Math.round(data.progress * 100)}% of ${data.totalKm} km${data.routeSource === 'road' ? ' by road' : ''}` : error ?? 'Locating…'}
          </p>
        </div>
        <Button variant={showFlights ? 'default' : 'outline'} size="sm" onClick={() => setShowFlights((v) => !v)} aria-pressed={showFlights} className={showFlights ? undefined : 'border-brand-blue text-brand-blue'}>
          {showFlights ? `Live aircraft${flightCount != null ? ` (${flightCount})` : ''}` : 'Live aircraft'}
        </Button>
        <Button variant="outline" size="sm" onClick={showMe} className="border-brand-blue text-brand-blue">
          Show me
        </Button>
        {onClose && (
          <button onClick={onClose} className="rounded-full px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100" aria-label="Close map">
            Close
          </button>
        )}
      </div>

      {status?.alerts.map((a) => (
        <p key={a.type} role="alert" className={`px-4 pb-2 text-xs font-semibold ${a.severity === 'warning' ? 'text-red-600' : 'text-amber-700'}`}>{a.message}</p>
      ))}
      {meNote && <p className="px-4 pb-2 text-xs font-semibold text-amber-700">{meNote}</p>}
      <div ref={el} style={fill ? undefined : { height }} className={`relative z-0 w-full bg-slate-100 ${fill ? 'min-h-80 flex-1' : ''}`} />

      {data && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
          <span className="font-semibold text-navy-950">
            {data.status === 'arrived' ? 'Arrived' : `Arrives in ${eta(data.etaMinutes)}`}
            {data.position.speedKmh ? ` · ${Math.round(data.position.speedKmh)} km/h` : ''}
          </span>
          {status && status.weather.level !== 'unknown' && (
            <span title={status.weather.reasons.join('; ') || 'Open-Meteo live weather'} className={`rounded-full px-2 py-0.5 font-bold ${status.weather.level === 'ok' ? 'bg-emerald-50 text-emerald-700' : status.weather.level === 'caution' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
              Weather: {status.weather.level === 'ok' ? 'clear' : status.weather.level}
            </span>
          )}
          <span
            className={`rounded-full px-2 py-0.5 font-bold ${data.position.source === 'gps' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}
            title={data.position.source === 'gps' ? 'Reported by the vehicle tracker' : 'No GPS fix from the operator — position estimated from the timetable'}
          >
            {data.position.source === 'gps' ? 'Live GPS' : 'Estimated from timetable'}
          </span>
        </div>
      )}
    </div>
  );
}
