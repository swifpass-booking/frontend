'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

/** Which app you get depends on who you are: gate staff never see the traveller site. */
export function RoleGate({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const home = user?.role === 'operator_staff' || user?.role === 'gate_agent' ? '/ops' : null;
  const blocked = !!home;

  useEffect(() => {
    if (ready && home && !pathname.startsWith('/payment')) router.replace(home);
  }, [ready, home, pathname, router]);

  // Not waiting for `ready`: the server cannot know who is signed in, and waiting would render every page empty.
  if (ready && blocked && !pathname.startsWith('/payment')) return <div className="min-h-screen bg-slate-50" />;
  return <>{children}</>;
}
