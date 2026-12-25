'use client';

import { useCallback, useEffect, useState } from 'react';
import { getShare, payShare, type ShareView as Share } from '@/api/features';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { PageContainer, PageHeading } from '@/components/shared/PageContainer';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { redirectToGateway } from '@/lib/payment';

const when = (iso: string) => `${formatDate(iso)} · ${formatTime(iso)}`;

/** The page behind a split-payment link: one person pays their own part. No sign-in needed. */
export default function ShareView() {
  const [token, setToken] = useState('');
  const [share, setShare] = useState<Share | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback((t: string) => {
    getShare(t)
      .then(setShare)
      .catch((e: Error) => setProblem(e.message));
  }, []);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('t') ?? '';
    setToken(t);
    load(t);
  }, [load]);

  async function pay(method: 'esewa' | 'khalti') {
    setBusy(true);
    setProblem('');
    try {
      redirectToGateway((await payShare(token, method)).gateway);
    } catch (e) {
      setProblem((e as Error).message);
      setBusy(false);
      load(token);
    }
  }

  return (
    <PageContainer width="lg">
      <PageHeading title="Your share" />
      {problem && <InlineMessage tone="error" className="mb-4">{problem}</InlineMessage>}
      {!share && !problem && <Skeleton className="h-32 bg-white" />}
      {share && (
        <Card>
          <CardContent className="flex flex-col gap-3 p-5 text-sm text-slate-600">
            <p className="text-base font-bold text-navy-950">{share.title}</p>
            <p>{share.providerName}{share.departsAt && ` · ${when(share.departsAt)}`}</p>
            <p>{share.name}, your part is <b className="text-navy-950">{formatMoney(share.amount)}</b> (fees included).</p>
            <p>{share.paidCount} of {share.shareCount} paid.</p>
            {share.status === 'confirmed' ? (
              <InlineMessage tone="success">Everyone has paid. The person who booked has all the tickets.</InlineMessage>
            ) : share.status !== 'pending_payment' ? (
              <InlineMessage tone="warning">This booking was not completed in time. Money already paid is refunded.</InlineMessage>
            ) : share.paid ? (
              <InlineMessage tone="success">You have paid. Tickets are issued when the others pay.</InlineMessage>
            ) : (
              <>
                {share.payBy && <p>Everyone must pay by {when(share.payBy)}, or the seats are released.</p>}
                <div className="flex gap-2">
                  <Button variant="brand" disabled={busy} onClick={() => pay('esewa')}>Pay with eSewa</Button>
                  <Button variant="outline" disabled={busy} onClick={() => pay('khalti')}>Pay with Khalti</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
}
