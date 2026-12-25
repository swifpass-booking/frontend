'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { addReview, type Share } from '@/api/features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { InlineMessage } from '@/components/shared/InlineMessage';
import { formatDate, formatMoney, formatTime } from '@/lib/format';

/** For the person who booked a split: each traveller's link and who has paid. */
export function ShareList({ shares, payBy }: { shares: Share[]; payBy?: string | null }) {
  const link = (s: Share) => `${window.location.origin}/share?t=${s.token}`;
  const copy = (s: Share) =>
    navigator.clipboard.writeText(link(s)).then(
      () => toast.success(`Link for ${s.name} copied`),
      () => window.prompt('Copy this link', link(s)),
    );
  return (
    <div className="px-5 py-4 text-sm text-slate-600">
      <p>Send each person their link. Tickets appear when all have paid{payBy && `, by ${formatDate(payBy)} ${formatTime(payBy)}`}.</p>
      <ul className="mt-3 flex flex-col gap-2">
        {shares.map((s) => (
          <li key={s.token} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2">
            <span><b className="text-navy-950">{s.name}</b> · {formatMoney(s.amount)}</span>
            {s.paid ? (
              <span className="font-semibold text-emerald-700">Paid</span>
            ) : (
              <span className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => copy(s)}>Copy link</Button>
                <Button variant="link" size="sm" asChild><a href={`/share?t=${s.token}`}>Pay</a></Button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReviewForm({ reference, token }: { reference: string; token: string | null }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState('');
  async function send(e: FormEvent) {
    e.preventDefault();
    setProblem('');
    try {
      await addReview({ reference, rating, comment }, token);
      setDone(true);
    } catch (err) {
      setProblem((err as Error).message);
    }
  }
  if (done) return <InlineMessage tone="success" className="mx-5 mb-4">Thank you. Your review is on the listing.</InlineMessage>;
  return (
    <form onSubmit={send} className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-5 py-4">
      <NativeSelect aria-label="Stars" value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-28">
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
      </NativeSelect>
      <Input aria-label="Your review" placeholder="How was the trip?" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} className="min-w-48 flex-1" />
      <Button variant="brand">Post review</Button>
      {problem && <InlineMessage tone="error" className="w-full">{problem}</InlineMessage>}
    </form>
  );
}
