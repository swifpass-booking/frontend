import type { TravelMode } from '@/types/domain';

export const MODES: { key: TravelMode; label: string }[] = [
  { key: 'air', label: 'Flights' },
  { key: 'bus', label: 'Buses' },
  { key: 'rail', label: 'Trains' },
  { key: 'event', label: 'Events' },
  { key: 'hotel', label: 'Hotels' },
  { key: 'resort', label: 'Resorts' },
  { key: 'hall', label: 'Event halls' },
];

/** The chips on the search form: the modes plus "International", which is a flights search limited to cross-border routes. */
export const PILLS: { key: TravelMode; label: string; international?: boolean }[] = [
  MODES[0],
  { key: 'air', label: 'International', international: true },
  ...MODES.slice(1),
];

export const MODE_LABEL: Record<TravelMode, string> = {
  air: 'Flights',
  bus: 'Buses',
  rail: 'Trains',
  event: 'Events',
  hotel: 'Hotels',
  resort: 'Resorts',
  hall: 'Event halls',
};

/** Modes booked at a single place ("city") rather than between two places. */
export const isVenueMode = (mode: TravelMode) => mode !== 'air' && mode !== 'bus' && mode !== 'rail';


/** Singular label for one offer ("Flight", "Bus"). */
export const MODE_NOUN: Record<TravelMode, string> = {
  air: 'Flight',
  bus: 'Bus',
  rail: 'Train',
  event: 'Event',
  hotel: 'Hotel',
  resort: 'Resort',
  hall: 'Event hall',
};

export const isStayMode = (mode: TravelMode) => mode === 'hotel' || mode === 'resort' || mode === 'hall';
