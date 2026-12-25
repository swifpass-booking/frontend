'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { lookupBooking, myBookings, type BookingRow } from '@/api/rest';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { FormField } from '@/components/shared/FormField';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { PageContainer, PageHeading } from '@/components/shared/PageContainer';
import { TicketHeaderBand } from '@/components/ticket/TicketHeaderBand';
import { TicketQr } from '@/components/ticket/TicketQr';
import { RescuePanel } from '@/components/ticket/RescuePanel';
import { ReviewForm, ShareList } from '@/components/ticket/GroupAndReview';
import { useAuth } from '@/context/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { formatDate, formatMoney, formatTime } from '@/lib/format';
import { redirectToGateway } from '@/lib/payment';
import { isOffline, loadOffline, saveOffline } from '@/lib/offline';

function BookingCard({ b, token, onMoved }: { b: BookingRow; token: string | null; onMoved: () => void }) {
  return (
    <Card>
      <TicketHeaderBand
        title={b.title}
        subtitle={`${b.providerName}${b.departsAt ? ` · ${formatDate(b.departsAt)} · ${formatTime(b.departsAt)}` : ''}`}
        right={<><p className="font-mono font-bold">{b.reference}</p><p className="text-navy-100/70">{formatMoney(b.total)}</p></>}
      />
      {b.cancelledByOperator ? (
        <RescuePanel bookingId={b.bookingId} token={token} onMoved={onMoved} />
      ) : b.status === 'pending_payment' && b.shares?.length ? (
        <ShareList shares={b.shares} payBy={b.payBy} />
      ) : b.status === 'confirmed' ? (
        <ul className="grid gap-4 p-5 sm:grid-cols-2">
          {b.tickets.map((t) => (
            <li key={t.ticketId} className="flex flex-col items-center gap-2 rounded-xl border border-slate-100 p-4">
              <p className="text-sm font-bold text-navy-950">{t.passengerName}</p>
              {(t.seatLabel || t.zoneLabel) && <p className="text-xs font-semibold text-brand-blue">{[t.zoneLabel, t.seatLabel && `Seat ${t.seatLabel}`].filter(Boolean).join(' · ')}</p>}
              <TicketQr code={t.code} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <p className="text-sm text-slate-600">Waiting for payment. If you already paid, your tickets appear here within a few minutes.</p>
          {b.gateway && <Button variant="brand" onClick={() => redirectToGateway(b.gateway!)}>Continue payment</Button>}
        </div>
      )}
      {b.status === 'confirmed' && !b.reviewed && !!b.departsAt && new Date(b.departsAt) <= new Date() && b.tickets.some((t) => t.status === 'redeemed') && <ReviewForm reference={b.reference} token={token} />}
    </Card>
  );
}

/** Signed-in only: the account's bookings, plus any looked up by reference and phone (e.g. one booked as a guest). */
export default function TicketsView() {
  const { user, token, ready } = useAuth();
  const router = useRouter();
  const [moved, setMoved] = useState(0); // bumped after a rebooking, to read the new tickets
  const [savedCopy, setSavedCopy] = useState(false);
  const { data: mine, loading, error } = useAsync(
    () =>
      myBookings(token).then(
        (rows) => {
          saveOffline(`tickets.${user!.id}`, rows);
          setSavedCopy(false);
          return rows;
        },
        (e) => {
          const rows = isOffline(e) ? loadOffline<BookingRow[]>(`tickets.${user!.id}`) : null;
          if (!rows) throw e;
          setSavedCopy(true);
          return rows;
        },
      ),
    [user?.id, token, moved],
    !!user,
  );
  const [found, setFound] = useState<BookingRow[]>([]);
  const [reference, setReference] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');

  async function lookup(e: FormEvent) {
    e.preventDefault();
    setLookupError('');
    setBusy(true);
    try {
      const row = await lookupBooking(reference.trim(), phone.trim());
      setFound((prev) => [row, ...prev.filter((p) => p.reference !== row.reference)]);
      setReference('');
      setPhone('');
    } catch (err) {
      setLookupError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (ready && !user) router.replace('/login?next=/tickets');
  }, [ready, user, router]);

  const rows = [...found, ...(mine ?? []).filter((m) => !found.some((f) => f.reference === m.reference))];

  if (!user) return <PageContainer width="lg"><Skeleton className="h-28" /></PageContainer>; // being sent to sign in

  return (
    <PageContainer width="lg">
      <PageHeading title="My tickets" subtitle="Your bookings, plus any you find by reference." />
      <Card>
        <form onSubmit={lookup} className="grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <FormField label="Booking reference"><Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="SWP-ABC123" /></FormField>
          <FormField label="Phone used to book"><Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+9779841000000" /></FormField>
          <Button variant="brand" disabled={busy || !reference.trim() || !phone.trim()}>{busy ? 'Finding…' : 'Find booking'}</Button>
          {lookupError && <InlineMessage tone="error" className="sm:col-span-3">{lookupError}</InlineMessage>}
        </form>
      </Card>

      {savedCopy && <InlineMessage tone="warning" className="mt-5">No connection. Showing the tickets saved on this device; their QR codes work at the gate.</InlineMessage>}
      {loading && <Skeleton className="mt-5 h-28 bg-white shadow-card" />}
      {error && <InlineMessage tone="error" className="mt-5">{error}</InlineMessage>}
      {!loading && !error && rows.length === 0 && <p className="mt-6 text-center text-sm text-slate-500">No bookings on this account yet.</p>}
      <div className="mt-5 flex flex-col gap-4">{rows.map((b) => <BookingCard key={b.reference} b={b} token={token} onMoved={() => setMoved((n) => n + 1)} />)}</div>
    </PageContainer>
  );
}
