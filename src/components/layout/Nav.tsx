'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CloseIcon, MenuIcon } from '@/components/icons';
import { Logo } from '@/components/shared/Logo';
import { useLang, useT } from '@/context/LangContext';
import { useAuth } from '@/context/AuthContext';
import { useTrip } from '@/context/TripContext';
import { useSignIn } from '@/components/auth/useSignIn';
import { cn } from '@/lib/utils';

const onScroll = (changed: () => void) => {
  window.addEventListener('scroll', changed, { passive: true });
  return () => window.removeEventListener('scroll', changed);
};

/** One list drives the desktop pill, the mobile menu and which item is highlighted. */
const NAV_ITEMS = [
  { href: '/', label: 'Book a trip', matches: ['/', '/results', '/checkout', '/confirmation'] },
  { href: '/planner', label: 'AI planner', matches: ['/planner'] },
  { href: '/tickets', label: 'My tickets', matches: ['/tickets'], signedIn: true },
];

/** Jumps to the home page's sections: shown beside the pages on wide screens, and in the mobile menu. */
const SECTION_ITEMS = [
  { href: '/#trips', label: 'Popular trips' },
  { href: '/#destinations', label: 'Destinations' },
  { href: '/#about', label: 'About' },
];

function CartButton({ count, className }: { count: number; className?: string }) {
  const t = useT();
  return (
    <Button asChild variant="outline" size="sm" className={cn('text-sm', className)}>
      <Link href="/checkout">
        {t('Cart')}
        {count > 0 && <Badge className="size-5 justify-center bg-brand-amber p-0 text-[11px] text-navy-950">{count}</Badge>}
      </Link>
    </Button>
  );
}

function LangToggle({ className }: { className?: string }) {
  const { lang, toggle } = useLang();
  const t = useT();
  return (
    <Button variant="outline" size="sm" className={cn('text-sm', className)} onClick={toggle} aria-label={t(lang === 'en' ? 'Switch to Nepali (names, voice)' : 'Switch to English (names, voice)')} title="Names language">
      {lang === 'en' ? 'ने' : 'EN'}
    </Button>
  );
}

function UserMenu({ buttonClassName }: { buttonClassName?: string }) {
  const { user, logout } = useAuth();
  const signIn = useSignIn();
  const [open, setOpen] = useState(false);
  const t = useT();
  if (!user) return <Button size="sm" className={cn('h-9 px-5 text-sm', buttonClassName)} onClick={signIn}>{t('Sign in')}</Button>;
  const initials = user.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-white/20">
        <span className="grid size-7 place-items-center rounded-full bg-brand-amber text-[12px] font-bold text-navy-950">{initials || 'U'}</span>
        <span className="hidden text-sm font-semibold sm:inline">{user.fullName.split(' ')[0]}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-50 mt-2 w-48 rounded-2xl bg-white p-1.5 text-navy-950 shadow-popover">
            <p className="truncate px-2.5 py-2 text-xs text-slate-400">{user.email || user.phoneE164}</p>
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => { setOpen(false); logout(); }}>{t('Sign out')}</Button>
          </div>
        </>
      )}
    </div>
  );
}

export default function Nav() {
  const pathname = usePathname();
  const { offer } = useTrip();
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = useT();
  const { user } = useAuth();
  const items = NAV_ITEMS.filter((n) => user || !n.signedIn);
  const cartCount = offer && pathname !== '/confirmation' ? 1 : 0;
  const active = (m: string[]) => m.includes(pathname);

  // At the top of the home page the bar is clear over the photo; once scrolled, and on every other page, it is frosted white.
  const scrolled = useSyncExternalStore(onScroll, () => window.scrollY > 16, () => false);
  const overlay = pathname === '/' && !scrolled;
  const pill = overlay ? 'border border-glass-border bg-glass text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] backdrop-blur-md hover:bg-white/30 hover:text-white' : '';

  return (
    <header className={cn('sticky top-0 z-40 transition-colors', overlay ? 'text-white' : 'bg-white/80 text-navy-950 shadow-card backdrop-blur-md')}>
      <div className="mx-auto flex max-w-7xl items-center h-[72px] justify-between px-4 sm:px-6">
        <Logo className="flex-1" />

        <nav className={cn('hidden items-center gap-1 rounded-2xl border p-1 text-sm font-medium backdrop-blur-md md:flex', overlay ? 'border-glass-border bg-glass' : 'border-border bg-secondary')}>
          {items.map((n) => (
            <Link key={n.href} href={n.href} className={cn('rounded-xl px-4 py-2 transition', active(n.matches) ? (overlay ? 'bg-white text-navy-950 shadow-popover' : 'bg-primary text-white') : overlay ? 'text-white hover:bg-white/20' : 'text-slate-600 hover:text-navy-950')}>
              {t(n.label)}
            </Link>
          ))}
          {SECTION_ITEMS.map((n) => (
            <Link key={n.href} href={n.href} className={cn('hidden rounded-xl px-4 py-2 transition xl:block', overlay ? 'text-white hover:bg-white/20' : 'text-slate-600 hover:text-navy-950')}>
              {t(n.label)}
            </Link>
          ))}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-1.5">
          <LangToggle className={pill} />
          <CartButton count={cartCount} className={cn('hidden sm:inline-flex', pill)} />
          <UserMenu buttonClassName={pill} />
          <Button variant="ghost" size="icon-sm" className={cn('md:hidden', overlay && 'text-white')} aria-label={t('Menu')} onClick={() => setMobileOpen((v) => !v)}>
            {mobileOpen ? <CloseIcon className="size-5" width={20} height={20} /> : <MenuIcon className="size-5" width={20} height={20} />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="absolute inset-x-3 top-full flex flex-col gap-1 rounded-3xl bg-white p-3 text-sm font-medium text-slate-500 shadow-popover md:hidden">
          {[...items, { href: '/checkout', label: 'Cart', matches: ['/checkout'] }].map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setMobileOpen(false)} className={cn('rounded-lg px-3 py-2 transition hover:bg-slate-100 hover:text-navy-950', active(n.matches) && 'font-semibold text-navy-950')}>
              {n.href === '/checkout' && cartCount ? `${t('Cart')} (${cartCount})` : t(n.label)}
            </Link>
          ))}
          {SECTION_ITEMS.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setMobileOpen(false)} className="rounded-lg px-3 py-2 transition hover:bg-slate-100 hover:text-navy-950">
              {t(n.label)}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
