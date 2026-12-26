'use client';

import { DatePicker } from '@/components/shared/DatePicker';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { addPhoto, addTrip, deletePhoto, getTrip, listingPage, saveTrip, type LayoutZone, type ListingService, type Scope, type TripLayout } from '@/api/features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { DataTable } from '@/components/shared/DataTable';
import { FormField } from '@/components/shared/FormField';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { SectionCard } from '@/components/shared/SectionCard';
import { MODE_LABEL } from '@/lib/offers';
import type { TravelMode } from '@/types/domain';

const digits = (s: string) => s.replace(/\D/g, '');

/** Add a trip on a service that already runs, or on a new route when `service` is null. */
function TripForm({ scope, token, service, providers, onDone }: { scope: Scope; token: string | null; service: ListingService | null; providers: { modes: string[] }[]; onDone: (message: string) => void }) {
  const modes = (providers[0]?.modes ?? []).filter((m) => ['air', 'bus', 'rail'].includes(m));
  const [day, setDay] = useState('');
  const [time, setTime] = useState('');
  const [price, setPrice] = useState('');
  const [capacity, setCapacity] = useState('');
  const [route, setRoute] = useState({ from: '', to: '', mode: modes[0] ?? 'bus' });
  const [problem, setProblem] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setProblem('');
    if (!day) return setProblem('Pick the date it leaves.');
    try {
      await addTrip(scope, { ...(service ? { serviceId: service.id } : { route }), departsAt: new Date(`${day}T${time}`).toISOString(), price: Number(price) * 100, capacity: Number(capacity) }, token);
      onDone('Trip added. It is on sale now.');
    } catch (err) {
      setProblem((err as Error).message);
    }
  }

  return (
    <SectionCard title={service ? `New trip: ${service.title}` : 'New route'}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
        {!service && (
          <>
            <FormField label="From city"><Input required value={route.from} onChange={(e) => setRoute({ ...route, from: e.target.value })} /></FormField>
            <FormField label="To city"><Input required value={route.to} onChange={(e) => setRoute({ ...route, to: e.target.value })} /></FormField>
            <FormField label="Type">
              <NativeSelect value={route.mode} onChange={(e) => setRoute({ ...route, mode: e.target.value })}>
                {modes.map((m) => <option key={m} value={m}>{MODE_LABEL[m as TravelMode]}</option>)}
              </NativeSelect>
            </FormField>
          </>
        )}
        <FormField label="Leaves on"><DatePicker value={day} onChange={setDay} /></FormField>
        <FormField label="Leaves at"><Input type="time" required value={time} onChange={(e) => setTime(e.target.value)} /></FormField>
        <FormField label="Price (NPR)"><Input required inputMode="numeric" value={price} onChange={(e) => setPrice(digits(e.target.value))} /></FormField>
        <FormField label="Seats"><Input required inputMode="numeric" value={capacity} onChange={(e) => setCapacity(digits(e.target.value))} /></FormField>
        <div className="flex gap-2 sm:col-span-3">
          <Button variant="brand">Add trip</Button>
          <Button type="button" variant="ghost" onClick={() => onDone('')}>Close</Button>
        </div>
      </form>
      {problem && <InlineMessage tone="error" className="mt-3">{problem}</InlineMessage>}
    </SectionCard>
  );
}

/** Price and seat classes of one trip. Seats are laid out from each class's seat count. */
export function TripEditor({ scope, token, tripId, onClose }: { scope: Scope; token: string | null; tripId: string; onClose: (saved: boolean) => void }) {
  const [trip, setTrip] = useState<TripLayout | null>(null);
  const [zones, setZones] = useState<LayoutZone[]>([]);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    getTrip(scope, tripId, token)
      .then((t) => {
        setTrip(t);
        setZones(t.zones.length ? t.zones : [{ code: 'STD', label: 'Standard', price: 100000, capacity: 30, reserved: true }]);
      })
      .catch((e: Error) => setProblem(e.message));
  }, [scope, tripId, token]);

  const set = (i: number, change: Partial<LayoutZone>) => setZones((all) => all.map((z, j) => (i === j ? { ...z, ...change } : z)));
  async function save(e: FormEvent) {
    e.preventDefault();
    setProblem('');
    try {
      await saveTrip(scope, tripId, zones, token);
      onClose(true);
    } catch (err) {
      setProblem((err as Error).message);
    }
  }
  const locked = !!trip?.layoutLocked;

  return (
    <SectionCard title={trip ? `Price and seats: ${trip.title}` : 'Price and seats'}>
      {locked && <p className="mb-3 text-sm text-slate-500">Seats are already sold or held, so only names and prices can change. Sold tickets keep their price.</p>}
      <form onSubmit={save} className="flex flex-col gap-3">
        {zones.map((z, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[100px_1fr_130px_100px_auto]">
            <FormField label="Code"><Input required disabled={locked} value={z.code} onChange={(e) => set(i, { code: e.target.value.toUpperCase() })} /></FormField>
            <FormField label="Class name"><Input required value={z.label} onChange={(e) => set(i, { label: e.target.value })} /></FormField>
            <FormField label="Price (NPR)"><Input required inputMode="numeric" value={z.price ? z.price / 100 : ''} onChange={(e) => set(i, { price: Number(digits(e.target.value)) * 100 })} /></FormField>
            <FormField label="Seats"><Input required disabled={locked} inputMode="numeric" value={z.capacity || ''} onChange={(e) => set(i, { capacity: Number(digits(e.target.value)) })} /></FormField>
            <Button type="button" variant="ghost" disabled={locked || zones.length === 1} onClick={() => setZones(zones.filter((_, j) => j !== i))}>Remove</Button>
            <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-5">
              <input type="checkbox" disabled={locked} checked={z.reserved} onChange={(e) => set(i, { reserved: e.target.checked })} className="accent-brand-blue" />
              Travellers pick their seat
            </label>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button variant="brand" disabled={!trip}>Save</Button>
          <Button type="button" variant="outline" disabled={locked} onClick={() => setZones([...zones, { code: `C${zones.length + 1}`, label: '', price: 0, capacity: 0, reserved: true }])}>Add class</Button>
          <Button type="button" variant="ghost" onClick={() => onClose(false)}>Close</Button>
        </div>
      </form>
      {problem && <InlineMessage tone="error" className="mt-3">{problem}</InlineMessage>}
    </SectionCard>
  );
}

/** A company's services: add trips and routes, upload real photos. */
export default function ManageView({ scope, token }: { scope: Scope; token: string | null }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Awaited<ReturnType<typeof listingPage>> | null>(null);
  const [adding, setAdding] = useState<ListingService | 'route' | null>(null);
  const [notice, setNotice] = useState('');
  const [problem, setProblem] = useState('');

  const load = useCallback(() => {
    listingPage(scope, { q: query.trim(), page: String(page) }, token)
      .then(setResult)
      .catch((e: Error) => setProblem(e.message));
  }, [scope, token, query, page]);
  useEffect(() => {
    const id = setTimeout(load, 250);
    return () => clearTimeout(id);
  }, [load]);

  const run = (work: Promise<unknown>) => {
    setProblem('');
    work.then(load).catch((e: Error) => setProblem(e.message));
  };

  return (
    <div className="flex flex-col gap-4">
      {notice && <InlineMessage tone="success">{notice}</InlineMessage>}
      {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
      {adding && (
        <TripForm
          key={adding === 'route' ? 'route' : adding.id}
          scope={scope}
          token={token}
          service={adding === 'route' ? null : adding}
          providers={result?.providers ?? []}
          onDone={(message) => {
            setNotice(message);
            setAdding(null);
            load();
          }}
        />
      )}
      <SectionCard title="Services">
        <div className="mb-4 flex flex-wrap gap-3">
          <Input type="search" aria-label="Search services" placeholder="Search service or company" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className="w-full sm:w-80" />
          {result?.providers.some((p) => p.modes.some((m) => ['air', 'bus', 'rail'].includes(m))) && <Button variant="outline" onClick={() => setAdding('route')}>New route</Button>}
        </div>
        {result && (
          <DataTable
            rows={result.services}
            rowKey={(s) => s.id}
            pageSize={result.pageSize}
            server={{ total: result.total, page, onPage: setPage }}
            empty="No services match."
            className="min-w-[640px]"
            columns={[
              { header: 'Service', cell: (s) => s.title, className: 'font-semibold text-navy-950' },
              { header: 'Company', cell: (s) => s.providerName },
              {
                header: 'Photos (click to remove)',
                cell: (s) => (
                  <div className="flex flex-wrap items-center gap-2">
                    {s.photos.map((p) => (
                      <button key={p.id} type="button" aria-label="Remove photo" onClick={() => window.confirm('Remove this photo?') && run(deletePhoto(scope, p.id, token))}>
                        <img src={p.url} alt="" className="size-10 rounded-lg object-cover" />
                      </button>
                    ))}
                    <label className="cursor-pointer text-sm font-semibold text-brand-blue">
                      Add
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file) run(addPhoto(scope, s.id, file, token));
                        }}
                      />
                    </label>
                  </div>
                ),
              },
              { header: <span className="sr-only">Actions</span>, className: 'text-right', cell: (s) => <Button variant="ghost" size="sm" onClick={() => setAdding(s)}>Add trip</Button> },
            ]}
          />
        )}
      </SectionCard>
    </div>
  );
}
