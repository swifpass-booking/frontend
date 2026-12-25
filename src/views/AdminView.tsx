'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore, type ReactNode, type SVGProps, type ReactElement } from 'react';
import { fleetVehicles, cancelTrip, searchSchedule, adminCompanies, companyDashboard, bookingPage, bookingById, userPage, adminRefund, adminStats } from '@/api/rest';
import { markDeparted } from '@/api/features';
import ManageView, { TripEditor } from '@/views/ManageView';
import DemandView from '@/views/DemandView';
import { formatMoney, formatDate, formatTime } from '@/lib/format';
import { ModeIcon, UsersIcon, TicketIcon, CalendarIcon, ClockIcon, MapPinIcon, DashboardIcon, CompanyIcon, QrIcon, ArrowLeftIcon } from '@/components/icons';
import { ConsoleSidebar } from '@/components/layout/ConsoleSidebar';
import LiveMap from '@/components/map/LiveMap';
import { MODE_LABEL } from '@/lib/offers';
import type { AuthUser } from '@/types/auth';
import type { AdminBookingRow, AdminDashboardData, AdminOccurrenceRow, CompanyRow, SchedulePage } from '@/types/admin';
import type { TravelMode } from '@/types/domain';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/shared/DataTable';
import { DetailItem } from '@/components/shared/DetailItem';
import { NativeSelect } from '@/components/ui/native-select';
import { DateRangePicker, type DayRange } from '@/components/shared/DateRangePicker';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { PageHeading } from '@/components/shared/PageContainer';
import { SectionCard } from '@/components/shared/SectionCard';

/** Badge colour per booking or trip status; anything else is neutral. */
const STATUS_TONE: Record<string, 'success' | 'warning' | 'destructive'> = {
  scheduled: 'success',
  confirmed: 'success',
  pending_payment: 'warning',
  refunded: 'warning',
  cancelled: 'destructive',
};

const statusText = (status: string) => status.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

const PAYMENT_METHOD_LABEL: Record<string, string> = { esewa: 'eSewa', khalti: 'Khalti', fonepay: 'FonePay', stripe: 'Stripe', card: 'Card' };

interface StatTileProps {
  icon: (props: SVGProps<SVGSVGElement>) => ReactElement;
  label: string;
  value: string | number;
  sub?: string;
}

function StatTile({ icon: Icon, label, value, sub }: StatTileProps) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-slate-400">
        <Icon className="h-4 w-4" width={16} height={16} />
        <span className="text-xs font-semibold uppercase tracking-wide">{label}</span>
      </div>
      <p className="mt-2 text-2xl font-extrabold text-navy-950">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
    </Card>
  );
}

function BookingsByMode({ rows }: { rows: { mode: TravelMode; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <SectionCard title="Bookings by mode">
      <div className="flex flex-col gap-3">
        {rows.map((r) => (
          <div key={r.mode} className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy-950/5 text-navy-800">
              <ModeIcon mode={r.mode} className="h-4 w-4" width={16} height={16} />
            </span>
            <span className="w-24 shrink-0 text-sm font-semibold text-navy-950">{MODE_LABEL[r.mode]}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-brand-blue" style={{ width: `${(r.count / max) * 100}%` }} />
            </div>
            <span className="w-6 shrink-0 text-right text-sm font-bold text-navy-950">{r.count}</span>
          </div>
        ))}
      </div>
    </SectionCard>
  );
}

function RecentBookings({ rows }: { rows: AdminBookingRow[] }) {
  return (
    <SectionCard title="Recent bookings">
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">No bookings yet.</p>
      ) : (
        <div className="-mx-2.5 flex flex-col gap-1">
          {rows.map((b) => (
            <a key={b.bookingId} href={bookingHref(b)} className="flex items-center gap-3 rounded-xl p-2.5 outline-none hover:bg-slate-50 focus-visible:ring-[3px] focus-visible:ring-ring/40">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-navy-950/5 text-navy-800">
                <ModeIcon mode={b.mode} className="h-4 w-4" width={16} height={16} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-navy-950">{b.title}</p>
                <p className="truncate text-xs text-slate-400">
                  {b.reference} · {b.passengers.length} pax · {b.contact.phoneE164}
                </p>
              </div>
              <span className="shrink-0 text-sm font-bold text-navy-950">{formatMoney(b.total)}</span>
            </a>
          ))}
        </div>
      )}
    </SectionCard>
  );
}

const bookingHref = (b: AdminBookingRow) => `#bookings/${b.bookingId}`;

function TripTitle({ mode, title }: { mode: TravelMode; title: string }) {
  return (
    <div className="flex items-center gap-2">
      <ModeIcon mode={mode} className="size-4 shrink-0 text-navy-800" width={16} height={16} />
      <span className="max-w-72 truncate text-navy-950" title={title}>{title}</span>
    </div>
  );
}

function BookingStatus({ b }: { b: AdminBookingRow }) {
  return (
    <>
      <Badge variant={STATUS_TONE[b.status] ?? 'default'}>{statusText(b.status)}</Badge>
      {b.refundDue && <Badge variant="destructive" className="ml-1.5">Refund due</Badge>}
    </>
  );
}

function BookingPage({ scope, id, token }: { scope: 'admin' | 'company'; id: string; token: string | null }) {
  const [booking, setBooking] = useState<AdminBookingRow | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    bookingById(scope, id, token)
      .then(setBooking)
      .catch((e: Error) => setProblem(e.message));
  }, [scope, id, token]);
  if (problem) return <InlineMessage tone="error">{problem}</InlineMessage>;
  if (!booking) return <p className="text-sm text-slate-400">Loading…</p>;
  const refund = async () => {
    const updated = await adminRefund(token, id);
    setBooking((cur) => cur && { ...cur, ...updated });
  };
  return <BookingDetail b={booking} onRefund={scope === 'admin' ? refund : undefined} />;
}

function BookingDetail({ b, onRefund }: { b: AdminBookingRow; onRefund?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function refund() {
    if (!window.confirm(`Refund ${formatMoney(b.total)} for ${b.reference}? Seats are released and tickets voided.`)) return;
    setBusy(true);
    setProblem('');
    try {
      await onRefund?.();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const when = (iso: string | null) => (iso ? `${formatDate(iso)} · ${formatTime(iso)}` : '—');
  return (
    <div className="flex flex-col gap-4">
      <Button asChild variant="link" size="sm" className="h-auto self-start text-sm">
        <a href="#bookings">
          <ArrowLeftIcon /> All bookings
        </a>
      </Button>
      {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
      <SectionCard title={b.title}>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <ModeIcon mode={b.mode} className="size-5 text-navy-800" width={20} height={20} />
          <span className="font-semibold text-navy-950">{b.reference}</span>
          <BookingStatus b={b} />
          {onRefund && b.payment.method === 'stripe' && (b.status === 'confirmed' || b.refundDue) && (
            <Button variant="outline" size="sm" disabled={busy} onClick={refund} className="ml-auto text-destructive">
              {busy ? 'Refunding…' : 'Refund'}
            </Button>
          )}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <DetailItem label="Company">{b.providerName}</DetailItem>
          <DetailItem label="Departs">{when(b.departsAt)}</DetailItem>
          <DetailItem label="Booked">{when(b.createdAt)}</DetailItem>
          <DetailItem label="Phone">{b.contact.phoneE164}</DetailItem>
          <DetailItem label="Email">{b.contact.email || '—'}</DetailItem>
          <DetailItem label="Paid">{when(b.paidAt)}</DetailItem>
        </div>
      </SectionCard>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <SectionCard title="Travellers">
          <DataTable
            rows={b.passengers.map((p, i) => ({ ...p, id: String(i) }))}
            rowKey={(p) => p.id}
            columns={[
              { header: 'Name', cell: (p) => p.fullName, className: 'text-navy-950' },
              { header: 'Seat', cell: (p) => p.seatLabel || '—', className: 'text-right' },
            ]}
          />
        </SectionCard>
        <SectionCard title="Payment">
          <div className="flex flex-col gap-2 text-sm">
            {[
              ['Method', PAYMENT_METHOD_LABEL[b.payment.method] || b.payment.method],
              ['Fare', formatMoney(b.subtotal)],
              ['Platform fee', formatMoney(b.fees)],
              ['Total', formatMoney(b.total)],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3 last:border-t last:border-slate-100 last:pt-2 last:font-bold">
                <span className="text-slate-500">{label}</span>
                <span className="tabular-nums text-navy-950">{value}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

/** Rows from the server, one page at a time. Searching waits for a pause in typing. */
function useServerTable<R>(fetcher: (params: Record<string, string>) => Promise<R>, filters: Record<string, string>) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<R | null>(null);
  const [problem, setProblem] = useState('');
  const key = JSON.stringify(filters);
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    setSeen(key);
    setPage(1);
  }
  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => {
      fetcher(Object.fromEntries(Object.entries({ ...filters, page: String(page) }).filter(([, v]) => v)))
        .then((r) => {
          if (cancelled) return;
          setResult(r);
          setProblem('');
        })
        .catch((e: Error) => !cancelled && setProblem(e.message));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, page]);
  return { result, problem, page, setPage };
}

function BookingsTable({ scope, token }: { scope: 'admin' | 'company'; token: string | null }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const { result, problem, page, setPage } = useServerTable((params) => bookingPage(scope, params, token), { q: query.trim(), status });
  return (
    <SectionCard title="All bookings">
      <div className="mb-4 flex flex-wrap gap-3">
        <Input type="search" aria-label="Search bookings" placeholder="Search reference, trip, traveller or contact" value={query} onChange={(e) => setQuery(e.target.value)} className="w-full sm:w-80" />
        <NativeSelect aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-48">
          <option value="">Any status</option>
          {['confirmed', 'pending_payment', 'cancelled', 'refund_due', 'refunded'].map((v) => (
            <option key={v} value={v}>{statusText(v)}</option>
          ))}
        </NativeSelect>
      </div>
      {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
      {!result && !problem && <p className="text-sm text-slate-400">Loading…</p>}
      {result && (
      <DataTable
        rows={result.bookings}
        rowKey={(b) => b.bookingId}
        pageSize={result.pageSize}
        server={{ total: result.total, page, onPage: setPage }}
        empty={query || status ? 'No bookings match.' : 'No bookings yet.'}
        className="min-w-[720px]"
        columns={[
          {
            header: 'Reference',
            cell: (b) => (
              <a href={bookingHref(b)} className="rounded font-semibold text-brand-blue outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40">
                {b.reference}
              </a>
            ),
          },
          { header: 'Trip', cell: (b) => <TripTitle mode={b.mode} title={b.title} /> },
          { header: 'Status', cell: (b) => <BookingStatus b={b} /> },
          { header: 'Method', cell: (b) => PAYMENT_METHOD_LABEL[b.payment.method] || b.payment.method },
          { header: 'Amount', cell: (b) => formatMoney(b.total), className: 'text-right font-semibold tabular-nums text-navy-950' },
        ]}
      />
      )}
    </SectionCard>
  );
}

const NO_FILTERS = { q: '', mode: '', provider: '', status: '', minPrice: '', maxPrice: '', seats: '', sort: 'time' };

/** The schedule: searched, filtered and paged by the server (about 300 departures a day). */
function ScheduleTable({ scope, token, companies }: { scope: 'admin' | 'company'; token: string | null; companies: CompanyRow[] }) {
  const [range, setRange] = useState<DayRange>(() => ({ from: new Date() }));
  const [filters, setFilters] = useState(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<SchedulePage | null>(null);
  const [problem, setProblem] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);

  async function departed(o: AdminOccurrenceRow) {
    if (!window.confirm(`Record that ${o.title} at ${formatTime(o.departsAt)} left just now? This cannot be changed later.`)) return;
    try {
      await markDeparted(scope, o.id, token);
      setNotice('Departure recorded.');
      setReload((n) => n + 1);
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  async function cancel(o: AdminOccurrenceRow) {
    if (!window.confirm(`Cancel ${o.title} at ${formatTime(o.departsAt)}? Its travellers are offered another trip. This cannot be undone.`)) return;
    try {
      const { affectedBookings } = await cancelTrip(scope, o.id, token);
      setNotice(`Trip cancelled. Bookings affected: ${affectedBookings}.`);
      setReload((n) => n + 1);
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  // Any change of filter starts again at the first page.
  const set = (change: Partial<typeof NO_FILTERS>) => {
    setFilters((f) => ({ ...f, ...change }));
    setPage(1);
  };

  const from = range.from.toLocaleDateString('en-CA');
  const to = (range.to ?? range.from).toLocaleDateString('en-CA');

  useEffect(() => {
    let cancelled = false;
    // A short wait, so typing does not send a request per letter.
    const id = setTimeout(() => {
      const params = Object.fromEntries(Object.entries({ ...filters, from, to, page: String(page) }).filter(([, v]) => v));
      searchSchedule(scope, params, token)
        .then((r) => {
          if (cancelled) return;
          setResult(r);
          setProblem('');
        })
        .catch((e: Error) => !cancelled && setProblem(e.message));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [scope, token, filters, from, to, page, reload]);

  const rows = result?.occurrences ?? [];
  const counts = result?.modeCounts ?? {};
  const all = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const manyDays = from !== to;

  return (
    <div className="flex flex-col gap-4">
    {editing && (
      <TripEditor
        key={editing}
        scope={scope}
        token={token}
        tripId={editing}
        onClose={(saved) => {
          setEditing(null);
          if (saved) {
            setNotice('Price and seats saved.');
            setReload((n) => n + 1);
          }
        }}
      />
    )}
    <SectionCard title="Schedule">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Input type="search" aria-label="Search trips" placeholder="Search route or company" value={filters.q} onChange={(e) => set({ q: e.target.value })} className="w-full sm:w-72" />
        <DateRangePicker
          value={range}
          onChange={(r) => {
            setRange(r);
            setPage(1);
          }}
        />
        <Button
          variant="ghost"
          onClick={() => {
            setRange({ from: new Date() });
            set(NO_FILTERS);
          }}
        >
          Reset
        </Button>
      </div>

      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {companies.length > 1 && (
          <NativeSelect aria-label="Company" value={filters.provider} onChange={(e) => set({ provider: e.target.value })}>
            <option value="">All companies</option>
            {[...companies].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </NativeSelect>
        )}
        <NativeSelect aria-label="Status" value={filters.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">Any status</option>
          <option value="scheduled">Scheduled</option>
          <option value="cancelled">Cancelled</option>
          <option value="completed">Completed</option>
        </NativeSelect>
        <NativeSelect aria-label="Seats" value={filters.seats} onChange={(e) => set({ seats: e.target.value })}>
          <option value="">Any seats</option>
          <option value="available">Seats available</option>
          <option value="soldout">Sold out</option>
        </NativeSelect>
        <div className="flex items-center gap-2">
          <Input type="number" min={0} inputMode="numeric" aria-label="Minimum price in NPR" placeholder="Min NPR" value={filters.minPrice} onChange={(e) => set({ minPrice: e.target.value.replace(/\D/g, '') })} />
          <Input type="number" min={0} inputMode="numeric" aria-label="Maximum price in NPR" placeholder="Max NPR" value={filters.maxPrice} onChange={(e) => set({ maxPrice: e.target.value.replace(/\D/g, '') })} />
        </div>
        <NativeSelect aria-label="Sort" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
          <option value="time">Earliest first</option>
          <option value="-time">Latest first</option>
          <option value="price">Cheapest first</option>
          <option value="-price">Most expensive first</option>
          <option value="-sold">Most seats sold</option>
        </NativeSelect>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {(['', ...Object.keys(MODE_LABEL)] as (TravelMode | '')[])
          .filter((m) => !m || counts[m] || filters.mode === m)
          .map((m) => (
            <Button key={m || 'all'} size="sm" variant={filters.mode === m ? 'default' : 'outline'} aria-pressed={filters.mode === m} onClick={() => set({ mode: m })}>
              {m ? MODE_LABEL[m] : 'All'} ({m ? (counts[m] ?? 0) : all})
            </Button>
          ))}
      </div>

      {notice && <InlineMessage tone="success" className="mb-3">{notice}</InlineMessage>}
      {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
      {!problem && !result && <p className="text-sm text-slate-400">Loading…</p>}
      {result && (
        <DataTable
          rows={rows}
          rowKey={(o) => o.id}
          empty="Nothing scheduled that matches."
          pageSize={result.pageSize}
          server={{ total: result.total, page, onPage: setPage }}
          className="min-w-[720px]"
          wrapperClassName="max-h-[60vh]"
          columns={[
            { header: manyDays ? 'Departs' : 'Time', cell: (o) => (manyDays ? `${formatDate(o.departsAt)} · ${formatTime(o.departsAt)}` : formatTime(o.departsAt)), className: 'font-semibold tabular-nums text-navy-950' },
            { header: 'Title', cell: (o) => <TripTitle mode={o.mode} title={o.title} /> },
            { header: 'Company', cell: (o) => o.providerName },
            { header: 'Price', cell: (o) => formatMoney(o.basePrice), className: 'tabular-nums' },
            { header: 'Seats sold', cell: (o) => `${o.seatsSold}/${o.capacity}`, className: 'tabular-nums' },
            { header: 'Status', cell: (o) => <Badge variant={STATUS_TONE[o.status] ?? 'default'}>{statusText(o.status)}</Badge> },
            {
              header: <span className="sr-only">Actions</span>,
              className: 'text-right',
              cell: (o) => {
                if (o.status !== 'scheduled') return null;
                const ahead = new Date(o.departsAt).getTime() - Date.now(); // ms until departure
                return (
                  <div className="flex justify-end gap-1 whitespace-nowrap">
                    {!o.departedAt && ahead < 3_600_000 && ahead > -86_400_000 && <Button variant="ghost" size="sm" onClick={() => departed(o)}>Departed now</Button>}
                    {ahead > 0 && <Button variant="ghost" size="sm" onClick={() => setEditing(o.id)}>Price & seats</Button>}
                    {ahead > 0 && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => cancel(o)}>Cancel trip</Button>}
                  </div>
                );
              },
            },
          ]}
        />
      )}
    </SectionCard>
    </div>
  );
}

function UsersTable({ token }: { token: string | null }) {
  const [query, setQuery] = useState('');
  const { result, problem, page, setPage } = useServerTable((params) => userPage(params, token), { q: query.trim() });
  return (
    <SectionCard title="Users">
      <Input type="search" aria-label="Search users" placeholder="Search name, email or phone" value={query} onChange={(e) => setQuery(e.target.value)} className="mb-4 w-full sm:w-80" />
      {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
      {!result && !problem && <p className="text-sm text-slate-400">Loading…</p>}
      {result && (
      <DataTable
        rows={result.users}
        rowKey={(u) => u.id}
        pageSize={result.pageSize}
        server={{ total: result.total, page, onPage: setPage }}
        empty="No users match."
        className="min-w-[560px]"
        columns={[
          { header: 'Name', cell: (u) => u.fullName, className: 'font-semibold text-navy-950' },
          { header: 'Contact', cell: (u) => u.email || u.phoneE164 },
          { header: 'Role', cell: (u) => <Badge variant={u.role === 'admin' ? 'brand' : 'default'}>{u.role}</Badge> },
          { header: 'Bookings', cell: (u) => u.bookingCount },
          { header: 'Joined', cell: (u) => formatDate(u.createdAt) },
        ]}
      />
      )}
    </SectionCard>
  );
}

type Section = 'overview' | 'companies' | 'bookings' | 'trips' | 'users' | 'fleet' | 'scanner' | 'listings' | 'demand';

const SECTIONS: { key: Section; label: string; icon: (props: SVGProps<SVGSVGElement>) => ReactElement }[] = [
  { key: 'overview', label: 'Overview', icon: DashboardIcon },
  { key: 'companies', label: 'Companies', icon: CompanyIcon },
  { key: 'bookings', label: 'Bookings', icon: TicketIcon },
  { key: 'trips', label: 'Trips & events', icon: CalendarIcon },
  { key: 'fleet', label: 'Live fleet', icon: MapPinIcon },
  { key: 'listings', label: 'Services & photos', icon: CompanyIcon },
  { key: 'demand', label: 'Demand', icon: ClockIcon },
  { key: 'users', label: 'Users', icon: UsersIcon },
  { key: 'scanner', label: 'QR scanner', icon: QrIcon },
];

function CompaniesTable({ rows }: { rows: CompanyRow[] }) {
  return (
    <SectionCard title="Companies">
      <DataTable
        rows={rows}
        rowKey={(c) => c.id}
        className="min-w-[560px]"
        columns={[
          { header: 'Company', cell: (c) => c.name, className: 'font-semibold text-navy-950' },
          { header: 'Type', cell: (c) => c.modes.map((m) => <Badge key={m} variant="brand" className="mr-1">{MODE_LABEL[m]}</Badge>) },
          { header: 'Services', cell: (c) => c.services },
          { header: 'Bookings', cell: (c) => c.bookings },
          { header: 'Fare revenue', cell: (c) => c.revenue && formatMoney(c.revenue), className: 'text-right font-semibold tabular-nums text-navy-950' },
        ]}
      />
    </SectionCard>
  );
}

/** What a company calls its schedule, by what it sells. */
const SCHEDULE_LABEL: Record<TravelMode, string> = { air: 'Flights', bus: 'Bus trips', rail: 'Trains', event: 'Shows & events', hotel: 'Stays', resort: 'Stays', hall: 'Hall bookings' };
const VEHICLE_MODES: TravelMode[] = ['air', 'bus', 'rail'];

function FleetView({ scope, token }: { scope: 'admin' | 'company'; token: string | null }) {
  const [vehicles, setVehicles] = useState<AdminOccurrenceRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    fleetVehicles(scope, token)
      .then((r) => {
        setVehicles(r.occurrences);
        setSelected(r.occurrences[0]?.id ?? null);
      })
      .catch((e: Error) => setProblem(e.message));
  }, [scope, token]);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<TravelMode | ''>('');
  const [company, setCompany] = useState('');
  const needle = query.trim().toLowerCase();
  const names = [...new Set(vehicles.map((o) => o.providerName))].sort();
  const shown = vehicles.filter((o) => (!mode || o.mode === mode) && (!company || o.providerName === company) && `${o.title} ${o.providerName}`.toLowerCase().includes(needle));
  return (
    <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[300px_1fr] lg:grid-rows-[minmax(0,1fr)]">
      <Card className="flex min-h-0 flex-col p-3">
        <h2 className="px-2 pb-2 pt-1 text-lg font-medium tracking-tight text-navy-950">Vehicles</h2>
        <div className="mb-3 flex flex-col gap-2 px-1">
          <Input type="search" aria-label="Search vehicles" placeholder="Search route or company" value={query} onChange={(e) => setQuery(e.target.value)} />
          {names.length > 1 && (
            <NativeSelect aria-label="Company" value={company} onChange={(e) => setCompany(e.target.value)}>
              <option value="">All companies</option>
              {names.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </NativeSelect>
          )}
          <div className="flex flex-wrap gap-1.5">
            {(['', ...VEHICLE_MODES.filter((m) => vehicles.some((o) => o.mode === m))] as const).map((m) => (
              <Button key={m || 'all'} size="sm" variant={mode === m ? 'default' : 'outline'} aria-pressed={mode === m} onClick={() => setMode(m)}>
                {m ? MODE_LABEL[m] : 'All'}
              </Button>
            ))}
          </div>
        </div>
        {problem && <InlineMessage tone="error">{problem}</InlineMessage>}
        {shown.length === 0 && <p className="px-2 py-3 text-sm text-slate-400">No vehicles in the next 24 hours match.</p>}
        <div className="flex max-h-[28rem] flex-col gap-1 overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1">
          {shown.map((o) => (
            <button
              key={o.id}
              onClick={() => setSelected(o.id)}
              className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition ${selected === o.id ? 'bg-brand-blue/10' : 'hover:bg-slate-50'}`}
            >
              <ModeIcon mode={o.mode} className="h-4 w-4 shrink-0 text-navy-800" width={16} height={16} />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-navy-950">{o.title}</span>
                <span className="block text-xs text-slate-400">
                  {formatDate(o.departsAt)} · {formatTime(o.departsAt)} · {o.providerName}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Card>
      <div className="min-h-0">{selected ? <LiveMap key={selected} occurrenceId={selected} fill /> : <p className="text-sm text-slate-400">Select a vehicle.</p>}</div>
    </div>
  );
}

const onHashChange = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};

interface AdminAppProps {
  user: AuthUser;
  token: string | null;
  onSignOut: () => void;
  /** The operator gate scanner, so admins and companies can admit guests too. */
  scanner: ReactNode;
}

/** The staff console. The super admin sees the whole platform; a company's staff see only their own company. */
export default function AdminApp({ user, token, onSignOut, scanner }: AdminAppProps) {
  const superAdmin = user.role === 'admin';
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // The open page lives in the URL (/admin#bookings), so a refresh or the back button keeps your place.
  const hash = useSyncExternalStore(onHashChange, () => window.location.hash.slice(1), () => '');
  const setSection = (key: Section) => {
    window.location.hash = key;
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const load: Promise<AdminDashboardData> = superAdmin
      ? Promise.all([adminStats(token), adminCompanies(token)]).then(([stats, companies]) => ({ stats, companies: companies.companies }))
      : companyDashboard(token);
    load
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError((err as Error).message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, superAdmin]);

  const company = superAdmin ? undefined : data?.companies.map((c) => c.name).join(', ');
  const modes = superAdmin ? [] : (data?.companies.flatMap((c) => c.modes) ?? []);
  const sections = superAdmin
    ? SECTIONS
    : SECTIONS.filter((s) => s.key !== 'companies' && s.key !== 'users' && (s.key !== 'fleet' || modes.some((m) => VEHICLE_MODES.includes(m)))).map((s) =>
        s.key === 'trips' && modes[0] ? { ...s, label: SCHEDULE_LABEL[modes[0]] } : s,
      );
  // An unknown page, or one this account does not have, shows the overview.
  const [page, bookingId] = hash.split('/');
  const section = sections.find((s) => s.key === page)?.key ?? 'overview';
  const role = superAdmin ? 'Super Admin' : 'Company';
  const title = section === 'overview' && company ? company : (sections.find((s) => s.key === section)?.label ?? '');

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans text-navy-950">
      <ConsoleSidebar role={role} user={user} items={sections} active={section} onSelect={setSection} onSignOut={onSignOut} bookingSite={superAdmin} />

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <span className="font-extrabold">Swiftpass {role}</span>
          <button onClick={onSignOut} className="text-sm font-semibold text-brand-blue">
            Sign out
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
          {sections.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setSection(key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${section === key ? 'bg-navy-950 text-white' : 'text-slate-600'}`}
            >
              {label}
            </button>
          ))}
          {superAdmin && (
          <Link href="/" className="shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold text-slate-600">
            Booking site
          </Link>
          )}
        </div>

        {/* The fleet map fills the window; every other page is as tall as its content. */}
        <main className={`mx-auto max-w-6xl px-4 py-8 sm:px-6 ${section === 'fleet' ? 'lg:flex lg:h-dvh lg:min-h-[36rem] lg:flex-col' : ''}`}>
          <PageHeading title={title} />

          {loading && <p className="text-sm text-slate-400">Loading…</p>}
          {error && <InlineMessage tone="error">{error}</InlineMessage>}

          {data && section === 'overview' && (
            <div className="flex flex-col gap-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {superAdmin && <StatTile icon={UsersIcon} label="Users" value={data.stats.totalUsers ?? 0} />}
                {superAdmin && <StatTile icon={UsersIcon} label="Companies" value={data.companies.length} />}
                <StatTile icon={TicketIcon} label="Bookings" value={data.stats.totalBookings} />
                <StatTile icon={ClockIcon} label="Revenue" value={formatMoney(data.stats.totalRevenue)} sub={superAdmin ? 'confirmed bookings' : 'fares, without platform fee'} />
                <StatTile icon={CalendarIcon} label="Upcoming departures" value={data.stats.upcomingOccurrences} />
              </div>
              <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
                <BookingsByMode rows={data.stats.bookingsByMode} />
                <RecentBookings rows={data.stats.recentBookings} />
              </div>
            </div>
          )}
          {section === 'bookings' && !bookingId && <BookingsTable scope={superAdmin ? 'admin' : 'company'} token={token} />}
          {section === 'bookings' && bookingId && <BookingPage key={bookingId} scope={superAdmin ? 'admin' : 'company'} id={bookingId} token={token} />}
          {data && section === 'companies' && <CompaniesTable rows={data.companies} />}
          {data && section === 'trips' && <ScheduleTable scope={superAdmin ? 'admin' : 'company'} token={token} companies={data.companies} />}
          {data && section === 'fleet' && <FleetView scope={superAdmin ? 'admin' : 'company'} token={token} />}
          {section === 'users' && <UsersTable token={token} />}
          {section === 'listings' && <ManageView scope={superAdmin ? 'admin' : 'company'} token={token} />}
          {section === 'demand' && <DemandView scope={superAdmin ? 'admin' : 'company'} token={token} />}
          {section === 'scanner' && scanner}
        </main>
      </div>
    </div>
  );
}
