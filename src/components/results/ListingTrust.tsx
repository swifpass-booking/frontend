'use client';

import { useEffect, useState } from 'react';
import { listingTrust, type Trust } from '@/api/features';
import { formatDate, formatTime } from '@/lib/format';

/** What the listing can show for itself. Nothing is estimated: missing information says so. */
export function ListingTrust({ serviceId }: { serviceId: string }) {
  const [data, setData] = useState<Trust | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    listingTrust(serviceId)
      .then(setData)
      .catch((e: Error) => setProblem(e.message));
  }, [serviceId]);

  if (problem) return <p className="px-1 text-sm text-destructive">{problem}</p>;
  if (!data) return <p className="px-1 text-sm text-slate-400">Loading…</p>;
  const { photos, departures: d, reviews: r } = data;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      {photos.length > 0 ? (
        <div className="flex gap-3 overflow-x-auto">
          {photos.map((src) => (
            <img key={src} src={src} alt="Photo from the operator" className="h-32 rounded-xl object-cover" />
          ))}
        </div>
      ) : (
        <p className="text-slate-500">No photos from the operator yet.</p>
      )}
      <div>
        <p className="font-bold text-navy-950">Departure record</p>
        {d.recorded === 0 ? (
          <p className="text-slate-500">No departures recorded yet.</p>
        ) : (
          <>
            <p className="text-slate-600">
              {d.onTime} of the last {d.recorded} left on time. Average delay {d.averageDelayMin} min.
            </p>
            <ul className="mt-1 text-xs text-slate-500">
              {d.recent.map((x) => (
                <li key={x.scheduled}>
                  {formatDate(x.scheduled)}: due {formatTime(x.scheduled)}, left {formatTime(x.departed)}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div>
        <p className="font-bold text-navy-950">Reviews from travellers whose ticket was scanned</p>
        {r.count === 0 ? (
          <p className="text-slate-500">No reviews yet.</p>
        ) : (
          <>
            <p className="text-slate-600">{r.average} out of 5, from {r.count}</p>
            <ul className="mt-2 flex flex-col gap-2">
              {r.items.map((x, i) => (
                <li key={i} className="text-slate-600">
                  <b className="text-navy-950">{x.name}</b> · {x.rating}/5 · {formatDate(x.date)}
                  {x.comment && <span className="block">{x.comment}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
