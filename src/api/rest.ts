/** Thin fetch wrapper for the real (non-mock) Django backend: auth, bookings, admin, carts.
 *  The voice concierge is a separate service — see api/voiceAgent.ts. */
import type { AdminBookingRow, AdminOccurrenceRow, AdminStats, AdminDashboardData, CompanyRow, AdminUserRow, SchedulePage } from '@/types/admin';
import type { BookingDraft, Money, Offer, PassportDetails, PaymentMethod, Place, SearchCriteria, SeatMap, SeatPick, Ticket, TravelMode, Zone } from '@/types/domain';
import { isVenueMode } from '../lib/offers';
import type { ScanCounts, ScanEvent, ScanVerdict } from '@/types/gate';

interface RequestOptions {
  method?: string;
  body?: unknown;
  token?: string | null;
  /** Anonymous owner of holds and carts: the chat session id. */
  guestKey?: string | null;
  headers?: Record<string, string>;
}

/** The web app's session lives in an httpOnly cookie that scripts cannot read. This placeholder only says "signed in". */
export const SESSION_TOKEN = 'cookie-session';

export async function request<T>(path: string, { method = 'GET', body, token, guestKey, headers: extra }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token && token !== SESSION_TOKEN) headers['Authorization'] = `Bearer ${token}`;
  headers['X-Requested-With'] = 'swiftpass'; // the backend only honours the cookie on writes that carry this header
  if (guestKey) headers['X-Guest-Key'] = guestKey;
  Object.assign(headers, extra);

  // In the browser /v1 is same-origin (proxied); while rendering on the server there is no origin, so name the API.
  const base = typeof window === 'undefined' ? `${process.env.API_UPSTREAM || 'http://localhost:8000'}/v1` : '/v1';
  const res = await fetch(`${base}${path}`, {
    cache: 'no-store',
    method,
    credentials: 'same-origin',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new Error('No connection. Check your internet and try again.'); // no status: isOffline() reads that
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(json?.error?.message || 'Something went wrong. Try again.'), { status: res.status });
  }
  return json as T;
}

export interface CreateBookingPayload {
  /** A group pays one booking in parts, one link per traveller. */
  split?: boolean;
  offer: BookingDraft['offer'];
  names: string[];
  /** One per traveller, required by the backend for international flights. */
  passports?: PassportDetails[];
  phone: string;
  email: string;
  payment: PaymentMethod;
  total: Money;
  /** Demo card, validated server-side against test numbers and never stored. */
  card?: { number: string; expiry: string; cvc: string };
  /** One seat label per traveller, in traveller order. Omit for general admission. */
  seats?: string[];
  /** A count-based zone to buy from instead of the standard fare. Never together with `seats`. */
  zoneId?: string;
}

/** One booking as the API returns it from /bookings/mine and /bookings/lookup. */
export interface BookingRow {
  shares?: { token: string; name: string; amount: Money; paid: boolean }[];
  payBy?: string | null;
  reviewed?: boolean;
  bookingId: string;
  reference: string;
  status: string;
  title: string;
  providerName: string;
  departsAt: string | null;
  total: Money;
  tickets: Ticket[];
  upcoming?: boolean;
  /** The operator cancelled this trip: offer the free move to another one. */
  cancelledByOperator?: boolean;
  /** Set while the booking waits for payment: where to send the traveller to finish paying. */
  gateway?: PaymentGateway | null;
}

/** The signed-in traveller's bookings, upcoming first. */
export const myBookings = (token: string | null) => request<{ bookings: BookingRow[] }>('/bookings/mine', { token }).then((r) => r.bookings);

export interface RescueOption {
  occurrenceId: string;
  mode: TravelMode;
  title: string;
  providerName: string;
  departsAt: string;
}

export const rescueOptions = (bookingId: string, token: string | null) =>
  request<{ options: RescueOption[] }>(`/bookings/${encodeURIComponent(bookingId)}/rescue`, { token });
export const rebook = (bookingId: string, occurrenceId: string, token: string | null) =>
  request<BookingRow>(`/bookings/${encodeURIComponent(bookingId)}/rescue`, { method: 'POST', body: { occurrenceId }, token });

export const cancelTrip = (scope: 'admin' | 'company', occurrenceId: string, token: string | null) =>
  request<{ affectedBookings: number }>(`/${scope}/occurrences/${encodeURIComponent(occurrenceId)}/cancel`, { method: 'POST', token });

/** How a guest (no account) gets their tickets back: the booking reference and the phone used to book. */
export const lookupBooking = (reference: string, phone: string) =>
  request<BookingRow>('/bookings/lookup', { method: 'POST', body: { reference, phone } });

/** Redirect instructions for eSewa/Khalti — present when the booking is pending payment. */
export interface PaymentGateway {
  provider: 'esewa' | 'khalti' | 'fonepay' | 'stripe';
  method: 'GET' | 'POST';
  url: string;
  fields?: Record<string, string>;
}

interface CreateBookingResponse {
  reference: string;
  status?: string;
  tickets: Ticket[];
  shares?: { token: string }[];
  gateway?: PaymentGateway;
}

/** Pass the same `idempotencyKey` when retrying so a repeat tap never books twice. */
export const createBooking = (payload: CreateBookingPayload, token: string | null, idempotencyKey?: string, guestKey?: string) =>
  request<CreateBookingResponse>('/bookings', {
    method: 'POST',
    body: payload,
    token,
    guestKey, // so seats this chat is holding count as the buyer's own
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
  });

export const adminStats = (token: string | null) => request<AdminStats>('/admin/stats', { token });
export const adminCompanies = (token: string | null) => request<{ companies: CompanyRow[] }>('/admin/companies', { token });
export const companyDashboard = (token: string | null) => request<Omit<AdminDashboardData, 'users'>>('/company/dashboard', { token });
export const adminOccurrences = (token: string | null) =>
  request<{ occurrences: AdminOccurrenceRow[] }>('/admin/occurrences', { token });
/** Filtered, paged departures, for the super admin or for the signed-in company. */
export const searchSchedule = (scope: 'admin' | 'company', params: Record<string, string>, token: string | null) =>
  request<SchedulePage>(`/${scope}/occurrences?${new URLSearchParams(params)}`, { token });
export const fleetVehicles = (scope: 'admin' | 'company', token: string | null) =>
  request<{ occurrences: AdminOccurrenceRow[] }>(`/${scope}/occurrences?fleet=1`, { token });
export interface Page {
  total: number;
  pageSize: number;
}
export const userPage = (params: Record<string, string>, token: string | null) =>
  request<Page & { users: AdminUserRow[] }>(`/admin/users?${new URLSearchParams(params)}`, { token });
export const bookingPage = (scope: 'admin' | 'company', params: Record<string, string>, token: string | null) =>
  request<Page & { bookings: AdminBookingRow[] }>(`/${scope}/bookings?${new URLSearchParams(params)}`, { token });
export const bookingById = (scope: 'admin' | 'company', id: string, token: string | null) =>
  request<AdminBookingRow>(`/${scope}/bookings/${encodeURIComponent(id)}`, { token });
/** Full Stripe refund: releases the seats and voids the tickets. Resolves with the updated booking. */
export const adminRefund = (token: string | null, bookingId: string) =>
  request<AdminBookingRow>(`/admin/bookings/${encodeURIComponent(bookingId)}/refund`, { method: 'POST', token });

/** Events an operator can scan against — open to operator staff as well as admins. */
export const scanOccurrences = (token: string | null) =>
  request<{ occurrences: AdminOccurrenceRow[] }>('/scan/occurrences', { token });

export const scanRedeem = (code: string, occurrenceId: string, gate: string, token: string | null) =>
  request<ScanVerdict>('/scan/redeem', {
    method: 'POST',
    body: { code, occurrenceId: occurrenceId || null, gate },
    token,
  });

export interface ManifestTicket {
  hash: string;
  passengerName: string;
  seatLabel: string | null;
  zoneLabel: string | null;
  status: string;
}

export const scanManifest = (occurrenceId: string, token: string | null) =>
  request<{ tickets: ManifestTicket[] }>(`/scan/manifest?occurrenceId=${encodeURIComponent(occurrenceId)}`, { token });

export const scanStats = (occurrenceId: string, token: string | null) =>
  request<ScanCounts>(`/scan/stats${occurrenceId ? `?occurrenceId=${encodeURIComponent(occurrenceId)}` : ''}`, {
    token,
  });

export const scanHistory = (occurrenceId: string, token: string | null) =>
  request<{ scans: ScanEvent[] }>(`/scan/history${occurrenceId ? `?occurrenceId=${encodeURIComponent(occurrenceId)}` : ''}`, {
    token,
  });

/** The shape Occurrence.to_offer_dict() actually sends — close to, but not
 *  identical to, the mock-driven `Offer` type (no `code`/`capacity`/
 *  `attributes`/`status`; has `details`/`rankingReason`/`quoteExpiresAt`
 *  instead). `toOffer` below bridges the two so a cart fetched from the real
 *  backend can be handed to the existing manual Checkout page. */
interface RawOffer {
  offerId: string;
  serviceId?: string;
  occurrenceId: string;
  mode: Offer['mode'];
  provider: Offer['provider'];
  title: string;
  titleNe?: string | null;
  origin: Place | null;
  destination: Place | null;
  venue: Place | null;
  departsAt: string;
  arrivesAt: string | null;
  durationMinutes: number | null;
  price: Money;
  fees: Money;
  seatsAvailable: number;
  capacity: number;
  hasReservedSeating: boolean;
  zones: Zone[];
  details: Record<string, unknown>;
}

export function toOffer(raw: RawOffer): Offer {
  return {
    offerId: raw.offerId,
    occurrenceId: raw.occurrenceId,
    serviceId: raw.serviceId,
    mode: raw.mode,
    title: raw.title,
    titleNe: raw.titleNe,
    code: null,
    provider: raw.provider,
    origin: raw.origin,
    destination: raw.destination,
    venue: raw.venue,
    departsAt: raw.departsAt,
    arrivesAt: raw.arrivesAt,
    durationMinutes: raw.durationMinutes,
    price: raw.price,
    fees: raw.fees,
    seatsAvailable: raw.seatsAvailable,
    capacity: raw.capacity,
    hasReservedSeating: raw.hasReservedSeating,
    zones: raw.zones,
    attributes: raw.details,
    status: 'scheduled',
  };
}

export interface RawCartItem {
  cartItemId: string;
  legIndex: number;
  offer: RawOffer;
  holdId: string | null;
  zoneId: string;
  seatLabels: string[];
  qty: number;
  lineTotal: Money;
}

export interface RawCart {
  cartId: string;
  items: RawCartItem[];
  subtotal: Money;
  fees: Money;
  total: Money;
  expiresAt: string;
}

export const getCart = (cartId: string, token: string | null, guestKey?: string | null) => request<RawCart>(`/carts/${cartId}`, { token, guestKey });

export const getSeatMap = (occurrenceId: string) =>
  request<SeatMap>(`/occurrences/${encodeURIComponent(occurrenceId)}/seatmap`);

/** The seats a cart item holds, as the SeatPicks checkout expects (undefined for count-based zones). */
export async function heldSeats(item: RawCartItem): Promise<SeatPick[] | undefined> {
  if (!item.seatLabels.length) return undefined;
  const map = await getSeatMap(item.offer.occurrenceId);
  const held = new Set(item.seatLabels);
  return map.sections.flatMap((s) =>
    s.rows.flatMap((r) => r.seats.flatMap((x) => (x && held.has(x.label) ? [{ label: x.label, zoneCode: s.code, zoneLabel: s.label, price: s.price, fee: s.fee }] : [])))
  );
}

/** Real backend search (POST /v1/search) — the same endpoint the voice agent's search_offers tool calls. */
export async function searchOffersApi(c: SearchCriteria, headers?: Record<string, string>): Promise<Offer[]> {
  const isEvent = isVenueMode(c.mode);
  const res = await request<{ offers: RawOffer[] }>('/search', {
    method: 'POST',
    headers,
    body: {
      legs: [{ from: isEvent ? '' : c.from || '', to: isEvent ? c.city || '' : c.to || '', date: c.date }],
      passengers: { adults: c.passengers || 1, children: 0, infants: 0 },
      modes: [c.mode],
    },
  });
  return res.offers.map(toOffer);
}

export interface MarketItem {
  title: string;
  detail: string;
  priceRupees: number | null;
  priceMaxRupees?: number | null;
  url?: string;
}
export interface MarketPrices { items: MarketItem[]; asOf: string | null }

const SOURCE_LABEL: Record<string, string> = { sasto: 'via Sasto Tickets', yeti: 'Yeti Airlines site', shree: 'Shree Airlines site', google_flights: 'Google Flights', bussewa: 'via BusSewa', '12go': 'via 12Go', booking_com: 'Booking.com', bandsintown: 'Bandsintown' };

const MARKET_KIND: Partial<Record<SearchCriteria['mode'], string>> = { air: 'flights', bus: 'buses', hotel: 'stays', resort: 'stays', event: 'events' };

/** Reference prices other sites show (GET /v1/market/*). Not bookable; null when this mode has no scraped data. */
export async function fetchMarket(c: SearchCriteria): Promise<MarketPrices | null> {
  const kind = MARKET_KIND[c.mode];
  if (!kind) return null;
  const q = new URLSearchParams(isVenueMode(c.mode) ? { city: c.city || '' } : { origin: c.from || '', destination: c.to || '' });
  if (c.date) q.set('date', c.date);
  for (const [k, v] of [...q]) if (!v) q.delete(k);
  const res = await request<{ asOf: string | null; items: Record<string, any>[] }>(`/market/${kind}?${q}`);
  const items = res.items.map((i): MarketItem => ({
    title: i.airline ?? i.operator ?? i.name,
    detail: [i.departs && i.arrives ? `${i.departs} → ${i.arrives}` : i.startsAt?.slice(0, 10), i.busType ?? i.stops, i.venue, i.rating != null ? `★ ${i.rating}` : null, SOURCE_LABEL[i.source] ?? null].filter(Boolean).join(' · '),
    priceRupees: i.priceRupees ?? null,
    priceMaxRupees: i.priceMaxRupees,
    url: i.url,
  }));
  return { items, asOf: res.asOf };
}

/** Hold seats (or a headcount) on an offer and put them in a fresh cart. Needs a signed-in traveller. */
export async function holdInCart(offer: Offer, qty: number, seats: SeatPick[], token: string | null, guestKey: string | null): Promise<string> {
  const zone = seats.length
    ? offer.zones.find((z) => z.code === seats[0].zoneCode)
    : offer.zones.find((z) => z.price.amount === offer.price.amount) ?? offer.zones[0];
  if (!zone || seats.some((s) => s.zoneCode !== zone.code)) throw new Error('Pick seats from one section, or use the full checkout for a mix.');
  const [hold, cart] = await Promise.all([
    request<{ holdId: string }>('/holds', {
      method: 'POST',
      token,
      guestKey,
      body: { occurrenceId: offer.occurrenceId, zoneId: zone.id, seatLabels: seats.map((s) => s.label), qty },
    }),
    request<{ cartId: string }>('/carts', { method: 'POST', token, guestKey, body: {} }),
  ]);
  await request(`/carts/${cart.cartId}/items`, { method: 'POST', token, guestKey, body: { holdId: hold.holdId } });
  return cart.cartId;
}

/** Cities that have scheduled trips/events for a mode — fills the search form's pickers. */
export const fetchCities = (mode: Offer['mode'], international = false) =>
  request<{ cities: string[] }>(`/places?mode=${encodeURIComponent(mode)}${international ? '&scope=international' : ''}`).then((r) => r.cities);

/** Upcoming offers for the home page highlights, straight from the database. */
export const fetchFeatured = (headers?: Record<string, string>) => request<{ offers: RawOffer[] }>('/featured', { headers }).then((r) => r.offers.map(toOffer));

/** Ask the backend to confirm a gateway payment (it re-checks with eSewa/Khalti before issuing tickets). */
export const verifyPayment = (params: { provider: 'esewa' | 'khalti' | 'fonepay' | 'stripe'; query?: Record<string, string>; data?: string; pidx?: string; sessionId?: string; failed?: boolean; ref?: string }) =>
  request<CreateBookingResponse>('/payments/verify', { method: 'POST', body: params });

export interface Tracking {
  occurrenceId: string;
  mode: Offer['mode'];
  title: string;
  departsAt: string;
  arrivesAt: string | null;
  origin: { name: string; city: string; lat: number; lng: number };
  destination: { name: string; city: string; lat: number; lng: number };
  position: { lat: number; lng: number; speedKmh: number | null; heading: number | null; updatedAt: string; source: 'gps' | 'simulated' };
  progress: number;
  status: 'not_started' | 'en_route' | 'arrived';
  etaMinutes: number | null;
  totalKm: number;
  /** Polyline [lat, lng][] — follows the road for buses, a straight line otherwise. */
  route: [number, number][];
  routeSource: 'road' | 'straight';
}

export const getTracking = (occurrenceId: string) => request<Tracking>(`/occurrences/${encodeURIComponent(occurrenceId)}/tracking`);

export interface TripAlert { type: 'delay' | 'weather'; severity: 'info' | 'warning'; message: string; messageNe: string }
export interface TripStatus {
  occurrenceId: string;
  status: Tracking['status'];
  etaMinutes: number | null;
  /** Minutes behind the timetable. Only known from a real GPS fix; null for an estimate. */
  delayMinutes: number | null;
  positionSource: 'gps' | 'simulated';
  weather: { level: 'ok' | 'caution' | 'high' | 'unknown'; reasons: string[]; source: string; available: boolean };
  alerts: TripAlert[];
}
export interface LiveFlight { icao24: string; callsign: string | null; lat: number; lng: number; altitudeM: number | null; speedKmh: number | null; heading: number | null; onGround: boolean }

export const getLiveFlights = () => request<{ flights: LiveFlight[]; available: boolean; stale: boolean }>('/live/flights');
export const getMyAlerts = (token: string | null) => request<{ alerts: (TripStatus & { bookingId: string; reference: string; title: string })[] }>('/live/alerts', { token });
/** Operator staff push the vehicle's real GPS fix; the live map then switches from "estimated" to "Live GPS". */
export const pushPosition = (occurrenceId: string, fix: { lat: number; lng: number; speedKmh?: number | null; heading?: number | null }, token: string | null) =>
  request<Tracking>(`/occurrences/${encodeURIComponent(occurrenceId)}/tracking`, { method: 'POST', body: fix, token });

export type StripeSimOutcome = string;
/** Dev only: end a simulated Stripe session a given way. Resolves with where to go next; declines reject with Stripe's message. */
export const simulateStripe = (sessionId: string, outcome: StripeSimOutcome) =>
  request<{ next: 'return' | 'cancel' | 'home' }>('/dev/stripe/simulate', { method: 'POST', body: { sessionId, outcome } });
