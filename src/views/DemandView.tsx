'use client';

import { useEffect, useState } from 'react';
import { demandReport, type DemandRow, type Scope } from '@/api/features';
import { DataTable } from '@/components/shared/DataTable';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { SectionCard } from '@/components/shared/SectionCard';
import { formatMoney } from '@/lib/format';

const npr = (amount: number) => formatMoney({ amount, currency: 'NPR' });

export default function DemandView({ scope, token }: { scope: Scope; token: string | null }) {
  const [rows, setRows] = useState<DemandRow[] | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    demandReport(scope, token)
      .then((r) => setRows(r.routes))
      .catch((e: Error) => setProblem(e.message));
  }, [scope, token]);

  return (
    <SectionCard title="How full each service runs">
      <p className="mb-4 text-sm text-slate-500">Trips of the last 30 days and the next 3. The suggested price is a simple rule on how full they ran, not a forecast.</p>
      {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
      {!rows && !problem && <p className="text-sm text-slate-400">Loading…</p>}
      {rows && (
        <DataTable
          rows={rows}
          rowKey={(r) => r.serviceId}
          empty="No trips in this period."
          className="min-w-[760px]"
          columns={[
            { header: 'Service', cell: (r) => r.title, className: 'font-semibold text-navy-950' },
            { header: 'Company', cell: (r) => r.providerName },
            { header: 'Trips', cell: (r) => r.trips, className: 'tabular-nums' },
            { header: 'Full', cell: (r) => `${r.fillPercent}%`, className: 'tabular-nums' },
            { header: 'Sold out', cell: (r) => r.soldOut, className: 'tabular-nums' },
            { header: 'Average price', cell: (r) => npr(r.averagePrice), className: 'tabular-nums' },
            { header: 'Suggested', cell: (r) => npr(r.suggestedPrice), className: 'font-semibold tabular-nums text-navy-950' },
            { header: 'Why', cell: (r) => r.reason },
          ]}
        />
      )}
    </SectionCard>
  );
}
