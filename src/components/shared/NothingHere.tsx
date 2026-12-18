'use client';

import Link from 'next/link';
import { fetchFeatured } from '@/api/rest';
import { FeaturedOffer } from '@/components/home/FeaturedOffer';
import { PageContainer } from '@/components/shared/PageContainer';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { useTrip } from '@/context/TripContext';
import { useAsync } from '@/hooks/useAsync';

/** A dead end with ways out: search, the planner, the traveller's tickets, and departures to pick from. */
export function NothingHere({ title, children }: { title: string; children: React.ReactNode }) {
  const { user } = useAuth();
  const { search } = useTrip();
  const { data: featured } = useAsync(() => fetchFeatured().catch(() => []), []);
  return (
    <PageContainer width="xl" className="py-16">
      <div className="text-center">
        <h1 className="text-3xl font-medium tracking-tight text-navy-950">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">{children}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild><Link href="/">Search trips</Link></Button>
          <Button asChild variant="outline"><Link href="/planner">Ask the AI planner</Link></Button>
          {user && <Button asChild variant="outline"><Link href="/tickets">My tickets</Link></Button>}
        </div>
      </div>
      {!!featured?.length && (
        <div className="mt-12">
          <h2 className="mb-3 text-2xl font-medium tracking-tight text-navy-950">Coming up</h2>
          <div className="grid gap-4 sm:grid-cols-3">{featured.slice(0, 3).map((o) => <FeaturedOffer key={o.offerId} offer={o} onSearch={search} />)}</div>
        </div>
      )}
    </PageContainer>
  );
}
