import type { SearchCriteria, TravelMode } from '@/types/domain';

const MODES: TravelMode[] = ['air', 'bus', 'rail', 'event', 'hotel', 'resort', 'hall'];
const TEXT = ['from', 'to', 'city', 'date'] as const;

/** A search lives in the /results address, so a reload, the back button or a shared link shows the same list. */
export function criteriaToQuery(c: SearchCriteria): string {
  const q = new URLSearchParams({ mode: c.mode, passengers: String(c.passengers || 1) });
  for (const k of TEXT) if (c[k]) q.set(k, c[k]);
  if (c.international) q.set('international', '1');
  if (c.offerIds?.length) q.set('offerIds', c.offerIds.join(','));
  return q.toString();
}

export function criteriaFromQuery(query: Record<string, string | string[] | undefined>): SearchCriteria | null {
  const one = (k: string) => (typeof query[k] === 'string' ? (query[k] as string) : '');
  const mode = one('mode') as TravelMode;
  if (!MODES.includes(mode)) return null;
  const c: SearchCriteria = { mode, date: one('date'), passengers: Math.max(1, Number(one('passengers')) || 1) };
  for (const k of TEXT) if (one(k)) c[k] = one(k);
  if (one('international')) c.international = true;
  if (one('offerIds')) c.offerIds = one('offerIds').split(',');
  return c;
}
