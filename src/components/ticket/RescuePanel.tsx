'use client';

import { useState } from 'react';
import { rebook, rescueOptions, type RescueOption } from '@/api/rest';
import { Button } from '@/components/ui/button';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { ModeIcon } from '@/components/icons';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatTime } from '@/lib/format';

/** Shown on a ticket whose trip the operator cancelled: free trips on the same route, one tap to move. */
export function RescuePanel({ bookingId, token, onMoved }: { bookingId: string; token: string | null; onMoved: () => void }) {
  const { data, loading, error } = useAsync(() => rescueOptions(bookingId, token), [bookingId, token], true);
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');

  async function move(o: RescueOption) {
    if (!window.confirm(`Move to ${o.providerName}, ${formatDate(o.departsAt)} ${formatTime(o.departsAt)}? No extra charge. Your old QR codes stop working.`)) return;
    setBusy(o.occurrenceId);
    setProblem('');
    try {
      await rebook(bookingId, o.occurrenceId, token);
      onMoved();
    } catch (e) {
      setProblem((e as Error).message);
      setBusy('');
    }
  }

  return (
    <div className="flex flex-col gap-3 px-5 py-4">
      <InlineMessage tone="warning">This trip was cancelled. Move to another one at no extra charge.</InlineMessage>
      {(error || problem) && <InlineMessage tone="error">{error || problem}</InlineMessage>}
      {loading && <p className="text-sm text-slate-400">Finding other trips…</p>}
      {data && data.options.length === 0 && <p className="text-sm text-slate-600">No free replacement in the next 3 days. Contact support with your booking reference for a refund.</p>}
      <ul className="flex flex-col gap-2">
        {data?.options.map((o) => (
          <li key={o.occurrenceId} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3">
            <ModeIcon mode={o.mode} className="size-5 text-navy-800" width={20} height={20} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-navy-950">{formatDate(o.departsAt)} · {formatTime(o.departsAt)}</span>
              <span className="block truncate text-xs text-slate-500">{o.providerName} · {o.title}</span>
            </span>
            <Button size="sm" disabled={!!busy} onClick={() => move(o)}>{busy === o.occurrenceId ? 'Moving…' : 'Switch free'}</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
