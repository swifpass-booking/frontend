'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CredentialsForm } from '@/components/auth/CredentialsForm';
import { Card } from '@/components/ui/card';
import { PageContainer } from '@/components/shared/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useQueryParam } from '@/hooks/useQueryParam';
import { safeNext } from '@/lib/safe-next';

export default function AuthView({ mode }: { mode: 'login' | 'register' }) {
  const { user } = useAuth();
  const router = useRouter();
  const raw = useQueryParam('next');
  const next = safeNext(raw);

  // Covers both a successful submit and arriving here already signed in.
  useEffect(() => {
    if (user) router.replace(next);
  }, [user, next, router]);

  const other = mode === 'login' ? 'register' : 'login';
  return (
    <PageContainer width="xl">
      <Card className="grid lg:grid-cols-2">
        <div className="hidden min-h-[560px] flex-col justify-end bg-[linear-gradient(to_top,rgba(6,26,68,0.85),rgba(6,26,68,0.15)),url(/hero.jpg)] bg-cover bg-center p-10 text-white lg:flex">
          <p className="text-3xl font-medium tracking-tight">Where to next?</p>
          <p className="mt-2 text-sm text-white/80">Flights, buses, hotels and event tickets in one booking.</p>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-col justify-center px-5 py-12">
          <h1 className="text-3xl font-medium tracking-tight text-navy-950">{mode === 'login' ? 'Sign in to Swiftpass' : 'Create your account'}</h1>
          <p className="mb-6 mt-1 text-sm text-slate-500">Manage bookings and speed up checkout</p>
          <CredentialsForm key={mode} mode={mode} />
          <p className="mt-5 text-center text-sm text-slate-500">
            {mode === 'login' ? 'New here? ' : 'Already have an account? '}
            <Link href={raw ? `/${other}?next=${encodeURIComponent(next)}` : `/${other}`} className="font-bold text-brand-blue hover:underline">
              {mode === 'login' ? 'Create account' : 'Sign in'}
            </Link>
          </p>
        </div>
      </Card>
    </PageContainer>
  );
}
