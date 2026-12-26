import { searchOffersApi } from '@/api/rest';
import { criteriaFromQuery, criteriaToQuery } from '@/lib/criteria';
import { forwardedHeaders } from '@/lib/server';
import ResultsView from '@/views/ResultsView';
import type { Offer } from '@/types/domain';

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const criteria = criteriaFromQuery(await searchParams);
  let offers: Offer[] = [];
  let error: string | null = null;
  if (criteria) {
    try {
      offers = await searchOffersApi(criteria, await forwardedHeaders());
    } catch (e) {
      error = (e as Error).message;
    }
  }
  return <ResultsView key={criteria ? criteriaToQuery(criteria) : ''} criteria={criteria} offers={offers} error={error} />;
}
