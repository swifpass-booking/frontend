/**
 * Display-layer domain types for the Swiftpass booking console.
 * Shaped to match what the backend (POST /v1/search, see api/rest.ts toOffer) returns.
 */

export type TravelMode = 'air' | 'bus' | 'rail' | 'event' | 'hotel' | 'resort' | 'hall';

export type Currency = 'NPR' | 'USD' | 'INR';

export interface Money {
  amount: number; // minor unit (paisa)
  currency: Currency;
}

export type PlaceKind = 'airport' | 'bus_park' | 'station' | 'venue';

export interface Place {
  id: string;
  kind: PlaceKind;
  code: string | null;
  name: string;
  nameNe?: string | null;
  city: string;
  country: string;
  timezone?: string;
}

export interface Zone {
  id: string;
  code: string;
  label: string;
  price: Money;
  fee: Money;
  seatsAvailable: number;
  isReservedSeating: boolean;
}

export interface Offer {
  offerId: string;
  occurrenceId: string;
  serviceId?: string;
  mode: TravelMode;
  title: string;
  /** Devanagari title, when the catalog has one (events). */
  titleNe?: string | null;
  code: string | null;
  provider: { id: string; displayName: string; displayNameNe?: string | null; isSelfServe: boolean };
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
  attributes: Record<string, unknown>;
  status: string;
}

export interface SeatPick {
  label: string;
  zoneCode: string;
  zoneLabel: string;
  price: Money;
  fee: Money;
}

export interface Seat {
  label: string;
  col: string;
  attributes: string[];
  state: 'available' | 'sold' | 'held';
}

export interface SeatSection {
  zoneId: string;
  code: string;
  label: string;
  price: Money;
  fee: Money;
  rows: { row: string; seats: (Seat | null)[] }[];
}

export interface SeatMap {
  occurrenceId: string;
  mode: TravelMode;
  isReservedSeating: boolean;
  sections: SeatSection[];
}

export interface SearchCriteria {
  mode: TravelMode;
  from?: string;
  to?: string;
  city?: string;
  date: string;
  passengers: number;
  /** Flights only: show just the routes that cross a border (the home page's International pill). */
  international?: boolean;
  /** Set by the AI planner: show only these offers, in this order. */
  offerIds?: string[];
}

export type PaymentMethod = 'esewa' | 'khalti' | 'fonepay' | 'stripe' | 'card';

export interface Ticket {
  status?: string;
  ticketId: string;
  passengerName: string;
  code: string;
  seatLabel?: string | null;
  zoneLabel?: string | null;
}

export interface PassportDetails {
  passportNumber: string;
  nationality: string; // ISO 3166-1 alpha-3, as printed in the MRZ
  birthDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  sex: 'M' | 'F' | 'X' | '';
}

export interface BookingDraft {
  offer: Offer;
  passengers: number;
  names: string[];
  /** One per traveller, in traveller order. Only for international flights. */
  passports?: PassportDetails[];
  phone: string;
  email: string;
  payment: PaymentMethod;
  total: Money;
  seats?: SeatPick[];
  /** Count-based zone the traveller chose (VIP, room type...). Absent = the standard fare. */
  zone?: Zone;
  reference?: string;
  tickets?: Ticket[];
}
