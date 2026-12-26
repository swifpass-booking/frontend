'use client';

import { useState, type FormEvent } from 'react';
import { joinWaitlist } from '@/api/features';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { useAuth } from '@/context/AuthContext';
import { isVenueMode } from '@/lib/offers';
import type { SearchCriteria } from '@/types/domain';

/** Shown when nothing has room: one email when seats or an extra trip open on this search. */
export function WaitlistForm({ criteria }: { criteria: SearchCriteria }) {
  const { user } = useAuth();
  const [typed, setEmail] = useState<string | null>(null);
  const email = typed ?? user?.email ?? ''; // the account arrives after the server-rendered page
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const [problem, setProblem] = useState('');
  const venue = isVenueMode(criteria.mode);
  const from = venue ? '' : (criteria.from ?? '');
  const to = (venue ? criteria.city : criteria.to) ?? '';
  if (!criteria.date || !(from || to)) return null;

  async function join(e: FormEvent) {
    e.preventDefault();
    setState('busy');
    setProblem('');
    try {
      await joinWaitlist({ email, mode: criteria.mode, from, to, date: criteria.date!, seats: criteria.passengers || 1 });
      setState('done');
    } catch (err) {
      setProblem((err as Error).message);
      setState('idle');
    }
  }

  return (
    <Card className="p-4">
      <p className="text-sm font-bold text-navy-950">Full, or nothing running? Get an email when seats open.</p>
      {state === 'done' ? (
        <InlineMessage tone="success" className="mt-3">You are on the waitlist. Seats go to whoever books first.</InlineMessage>
      ) : (
        <form onSubmit={join} className="mt-3 flex flex-wrap gap-2">
          <Input type="email" required aria-label="Email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full sm:w-72" />
          <Button variant="brand" disabled={state === 'busy'}>Alert me</Button>
        </form>
      )}
      {problem && <InlineMessage tone="error" className="mt-3">{problem}</InlineMessage>}
    </Card>
  );
}
