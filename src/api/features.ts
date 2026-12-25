/** Listing trust, waitlist, split payment, reviews and company self-service. */
import { request, SESSION_TOKEN, type PaymentGateway, type Page } from '@/api/rest';
import type { Money } from '@/types/domain';

export interface Trust {
  photos: string[];
  departures: { recorded: number; onTime: number; averageDelayMin: number | null; recent: { scheduled: string; departed: string }[] };
  reviews: { count: number; average: number | null; items: { name: string; rating: number; comment: string; date: string }[] };
}
export const listingTrust = (serviceId: string) => request<Trust>(`/services/${encodeURIComponent(serviceId)}/trust`);

export const joinWaitlist = (body: { email: string; mode: string; from: string; to: string; date: string; seats: number }) =>
  request<{ waiting: boolean }>('/waitlist', { method: 'POST', body });

export interface Share {
  token: string;
  name: string;
  amount: Money;
  paid: boolean;
}
export interface ShareView extends Share {
  title: string;
  providerName: string;
  departsAt: string | null;
  status: string;
  payBy: string | null;
  paidCount: number;
  shareCount: number;
}
export const getShare = (token: string) => request<ShareView>(`/shares/${encodeURIComponent(token)}`);
export const payShare = (token: string, method: 'esewa' | 'khalti') =>
  request<{ gateway: PaymentGateway }>(`/shares/${encodeURIComponent(token)}/pay`, { method: 'POST', body: { method } });

export const addReview = (body: { reference: string; rating: number; comment: string; phone?: string }, token: string | null) =>
  request<{ reviewed: boolean }>('/reviews', { method: 'POST', body, token });

// ---- console: a company's own listings (the super admin uses the same calls across all)
export type Scope = 'admin' | 'company';

export interface ListingService {
  id: string;
  title: string;
  mode: string;
  providerName: string;
  photos: { id: number; url: string }[];
}
export const listingPage = (scope: Scope, params: Record<string, string>, token: string | null) =>
  request<Page & { services: ListingService[]; providers: { id: string; name: string; modes: string[] }[] }>(`/${scope}/services?${new URLSearchParams(params)}`, { token });

export interface NewTrip {
  serviceId?: string;
  route?: { from: string; to: string; mode: string };
  departsAt: string;
  price: number;
  capacity: number;
}
export const addTrip = (scope: Scope, body: NewTrip, token: string | null) => request<{ id: string }>(`/${scope}/trips`, { method: 'POST', body, token });

export interface LayoutZone {
  code: string;
  label: string;
  price: number;
  capacity: number;
  reserved: boolean;
}
export interface TripLayout {
  id: string;
  title: string;
  seatsSold: number;
  layoutLocked: boolean;
  zones: LayoutZone[];
}
export const getTrip = (scope: Scope, id: string, token: string | null) => request<TripLayout>(`/${scope}/trips/${encodeURIComponent(id)}`, { token });
export const saveTrip = (scope: Scope, id: string, zones: LayoutZone[], token: string | null) =>
  request<TripLayout>(`/${scope}/trips/${encodeURIComponent(id)}`, { method: 'POST', body: { zones }, token });
export const markDeparted = (scope: Scope, id: string, token: string | null) =>
  request<{ departedAt: string }>(`/${scope}/trips/${encodeURIComponent(id)}/departed`, { method: 'POST', body: {}, token });

/** The photo's bytes are the request body, so this cannot go through `request`, which sends JSON. */
export async function addPhoto(scope: Scope, serviceId: string, file: File, token: string | null) {
  const headers: Record<string, string> = { 'Content-Type': file.type, 'X-Requested-With': 'swiftpass' };
  if (token && token !== SESSION_TOKEN) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`/v1/${scope}/services/${encodeURIComponent(serviceId)}/photos`, { method: 'POST', credentials: 'same-origin', headers, body: file });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error?.message || 'Could not upload the photo.');
}
export const deletePhoto = (scope: Scope, id: number, token: string | null) => request(`/${scope}/photos/${id}`, { method: 'DELETE', token });

export interface DemandRow {
  serviceId: string;
  title: string;
  providerName: string;
  trips: number;
  fillPercent: number;
  soldOut: number;
  averagePrice: number;
  suggestedPrice: number;
  reason: string;
}
export const demandReport = (scope: Scope, token: string | null) => request<{ routes: DemandRow[] }>(`/${scope}/demand`, { token });
