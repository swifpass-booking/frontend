'use client';

import { Button } from '@/components/ui/button';
import { useEffect, useRef, useState } from 'react';
import { pushPosition, scanOccurrences } from '@/api/rest';
import StaffLoginView from '@/views/StaffLoginView';
import { useAsync } from '@/hooks/useAsync';
import { useAuth } from '@/context/AuthContext';

/** Driver tracker: an operator picks their trip and this phone sends its real GPS to the live map every few seconds. */
export default function Page() {
  const { user, token, ready } = useAuth();
  const allowed = user?.role === 'operator_staff' || user?.role === 'admin';
  const { data } = useAsync(() => scanOccurrences(token), [token], ready && allowed);
  const [occ, setOcc] = useState('');
  const [note, setNote] = useState('Not sharing.');
  const watch = useRef<number | null>(null);
  const last = useRef(0);

  const stop = () => {
    if (watch.current != null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    setNote('Not sharing.');
  };
  useEffect(() => stop, []); // stop when the page closes

  function start() {
    if (!occ) return setNote('Pick a trip first.');
    if (!navigator.geolocation) return setNote('This phone has no GPS.');
    setNote('Finding GPS…');
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        if (Date.now() - last.current < 4000) return; // the browser fires often; the map needs a fix every few seconds
        last.current = Date.now();
        const { latitude: lat, longitude: lng, speed, heading } = p.coords;
        pushPosition(occ, { lat, lng, speedKmh: speed != null ? speed * 3.6 : null, heading }, token)
          .then(() => setNote(`Sharing live GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`))
          .catch((e: Error) => setNote(e.message));
      },
      (e) => setNote(e.message),
      { enableHighAccuracy: true, maximumAge: 2000 },
    );
  }

  if (!ready) return <div className="min-h-screen bg-slate-50" />;
  if (!allowed) return <StaffLoginView area="ops" />;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-4 bg-slate-50 p-5">
      <h1 className="text-xl font-medium tracking-tight text-navy-950">Driver tracker</h1>
      <select value={occ} onChange={(e) => setOcc(e.target.value)} className="field-input">
        <option value="">Choose your trip…</option>
        {data?.occurrences.filter((o) => o.mode !== 'event').map((o) => (
          <option key={o.id} value={o.id}>{o.title} · {new Date(o.departsAt).toLocaleString()}</option>
        ))}
      </select>
      <div className="flex gap-3">
        <Button size="lg" onClick={start} className="flex-1">Start sharing</Button>
        <Button size="lg" variant="outline" onClick={stop} className="flex-1">Stop</Button>
      </div>
      <p role="status" className="text-sm text-slate-600">{note}</p>
      <p className="text-xs text-slate-400">Keep this page open and the screen on. Travellers see “Live GPS” on their map while you share.</p>
    </main>
  );
}
