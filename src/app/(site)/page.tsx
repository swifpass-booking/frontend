import { fetchFeatured } from '@/api/rest';
import { forwardedHeaders } from '@/lib/server';
import HomeView from '@/views/HomeView';

export default async function Page() {
  const featured = await fetchFeatured(await forwardedHeaders()).catch(() => []);
  return <HomeView featured={featured} />;
}
