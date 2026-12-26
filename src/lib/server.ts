import { headers } from 'next/headers';

/** Server-side calls go straight to the API; passing the visitor's address on keeps its rate limits per visitor. */
export async function forwardedHeaders(): Promise<Record<string, string>> {
  const ip = (await headers()).get('x-forwarded-for');
  const out: Record<string, string> = {};
  if (ip) out['X-Forwarded-For'] = ip;
  return out;
}
