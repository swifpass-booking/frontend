import { PageContainer } from '@/components/shared/PageContainer';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <PageContainer width="full" className="py-6">
      <p role="status" className="mb-3 text-sm text-slate-500">Searching…</p>
      <Skeleton className="h-28 bg-white shadow-card" />
    </PageContainer>
  );
}
