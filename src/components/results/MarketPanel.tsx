'use client';

import { Card, CardContent } from '@/components/ui/card';
import { useAsync } from '@/hooks/useAsync';
import { fetchMarket } from '@/api/rest';
import type { SearchCriteria } from '@/types/domain';

const rupees = (n: number) => `NPR ${n.toLocaleString('en-NP')}`;

function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return min < 60 ? `${min} min ago` : `${Math.round(min / 60)} h ago`;
}

/** Prices other sites show right now, for comparison with Swiftpass offers. Reference only: nothing here can be booked.
 *  Renders nothing when there is no scraped data, so a missing scraper never shows an error on the results page. */
export default function MarketPanel({ criteria }: { criteria: SearchCriteria }) {
  const { data } = useAsync(() => fetchMarket(criteria).catch(() => null), [JSON.stringify(criteria)]);
  if (!data?.items.length) return null;
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-sm font-bold text-navy-950">Prices on other sites</p>
        <p className="mb-3 text-xs text-slate-500">For comparison only, not bookable here{data.asOf ? ` · updated ${ago(data.asOf)}` : ''}</p>
        <ul className="divide-y divide-slate-100">
          {data.items.slice(0, 5).map((i, n) => (
            <li key={n} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold text-navy-950">{i.title}</p>
                {i.detail && <p className="truncate text-xs text-slate-500">{i.detail}</p>}
              </div>
              {i.priceRupees != null && (
                <p className="shrink-0 font-bold text-navy-950">{rupees(i.priceRupees)}{i.priceMaxRupees ? `–${i.priceMaxRupees.toLocaleString('en-NP')}` : ''}</p>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
