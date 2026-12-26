'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { criteriaToQuery } from '@/lib/criteria';
import type { Contact } from '@/lib/contact-collect';
import type { BookingDraft, Offer, SearchCriteria, SeatPick } from '@/types/domain';

export interface Buyer {
  guestKey?: string;
  contact?: Contact;
}

interface Trip {
  criteria: SearchCriteria | null;
  offer: Offer | null;
  passengers: number;
  seats: SeatPick[];
  zoneId: string;
  booking: BookingDraft | null;
  /** Set when the offer came from the chat: who holds its seats, and what a signed-out traveller told it. */
  buyer?: Buyer;
  /** The planner was opened from a mic button: it should begin listening. */
  voiceStart: boolean;
}

interface TripApi extends Trip {
  /** False until the saved trip has been read back after a page load: do not say "nothing selected" before that. */
  restored: boolean;
  search: (c: SearchCriteria) => void;
  select: (offer: Offer, passengers?: number, seats?: SeatPick[], zoneId?: string, buyer?: Buyer) => void;
  confirm: (booking: BookingDraft) => void;
  openPlanner: (voice?: boolean) => void;
  reset: () => void;
}

const EMPTY: Trip = { criteria: null, offer: null, passengers: 1, seats: [], zoneId: '', booking: null, voiceStart: false };
// The chosen trip survives a reload of the checkout, in this tab only.
const SAVED = 'swiftpass.checkout';
type Picked = Pick<Trip, 'offer' | 'passengers' | 'seats' | 'zoneId' | 'buyer'>;

const TripContext = createContext<TripApi | null>(null);

/** The booking journey (search → offer → checkout → confirmation) lives here; every page reads it and moves with these verbs. */
export function TripProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip>(EMPTY);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    try {
      const saved: Picked | null = JSON.parse(sessionStorage.getItem(SAVED) || 'null');
      if (saved) setTrip((t) => (t.offer ? t : { ...t, ...saved }));
    } catch { /* storage blocked or damaged: start empty */ }
    setRestored(true);
  }, []);
  const go = useCallback((path: string) => {
    router.push(path);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [router]);

  const api = useMemo<TripApi>(() => ({
    ...trip,
    restored,
    search: (c) => { setTrip((t) => ({ ...t, criteria: c, passengers: c.passengers || 1 })); go(`/results?${criteriaToQuery(c)}`); },
    select: (offer, passengers, seats, zoneId, buyer) => {
      const picked: Picked = { offer, buyer, seats: seats ?? [], zoneId: zoneId ?? '', passengers: passengers ?? trip.passengers };
      try { sessionStorage.setItem(SAVED, JSON.stringify(picked)); } catch { /* storage blocked: a reload forgets it */ }
      setTrip((t) => ({ ...t, ...picked }));
      go('/checkout');
    },
    confirm: (booking) => { sessionStorage.removeItem(SAVED); setTrip((t) => ({ ...t, booking })); go('/confirmation'); },
    openPlanner: (voice = false) => { setTrip((t) => ({ ...t, voiceStart: voice })); go('/planner'); },
    reset: () => { sessionStorage.removeItem(SAVED); setTrip(EMPTY); },
  }), [trip, restored, go]);

  return <TripContext.Provider value={api}>{children}</TripContext.Provider>;
}

export function useTrip(): TripApi {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used inside <TripProvider>');
  return ctx;
}
