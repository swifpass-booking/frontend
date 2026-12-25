'use client';

import { useEffect, useState, type ReactElement, type SVGProps } from 'react';
import Link from 'next/link';
import { GlobeIcon, LogoutIcon, MoreIcon, SidebarIcon } from '@/components/icons';
import type { AuthUser } from '@/types/auth';
import { cn } from '@/lib/utils';

const KEY = 'swiftpass.sidebarCollapsed';
const ITEM = 'flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition';
const IDLE = 'text-navy-100/70 hover:bg-white/5 hover:text-white';
const MENU_ITEM = 'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-navy-950 hover:bg-slate-100';

interface ConsoleSidebarProps<K extends string> {
  role: string;
  user: AuthUser;
  items: { key: K; label: string; icon: (props: SVGProps<SVGSVGElement>) => ReactElement }[];
  active: K;
  onSelect: (key: K) => void;
  onSignOut: () => void;
  /** Super admin only: company staff never see the traveller site. */
  bookingSite: boolean;
}

/** Desktop sidebar of the staff consoles. Collapses to icons; the choice is remembered. */
export function ConsoleSidebar<K extends string>({ role, user, items, active, onSelect, onSignOut, bookingSite }: ConsoleSidebarProps<K>) {
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => setCollapsed(localStorage.getItem(KEY) === '1'), []);
  const toggle = () => {
    localStorage.setItem(KEY, collapsed ? '0' : '1');
    setCollapsed(!collapsed);
    setMenu(false);
  };

  const contact = user.email || user.phoneE164;
  const avatar = <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-amber text-xs font-bold text-navy-950">{user.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>;
  const who = (muted: string) => (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold">{user.fullName}</span>
      <span className={cn('block truncate text-xs', muted)}>{contact}</span>
    </span>
  );

  return (
    <aside className={cn('sticky top-0 z-20 hidden h-screen shrink-0 flex-col bg-navy-950 p-3 text-white transition-[width] md:flex', collapsed ? 'w-[68px]' : 'w-60')}>
      <div className={cn('mb-6 flex items-center gap-2 pt-1', collapsed ? 'flex-col' : 'pl-2')}>
        <img src="/logo.png" alt="" className="size-8 shrink-0 rounded-lg bg-white object-contain p-0.5" />
        {!collapsed && (
          <span className="min-w-0 flex-1 truncate text-lg font-extrabold tracking-tight">
            Swiftpass <span className="block text-xs font-semibold text-brand-amber">{role}</span>
          </span>
        )}
        <button onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className={cn('rounded-lg p-2', IDLE)}>
          <SidebarIcon className="size-5" />
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {items.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => onSelect(key)} title={collapsed ? label : undefined} aria-label={label} aria-current={active === key ? 'page' : undefined} className={cn(ITEM, collapsed && 'justify-center px-0', active === key ? 'bg-white/10 text-white' : IDLE)}>
            <Icon className="size-[18px] shrink-0" />
            {!collapsed && label}
          </button>
        ))}
        {bookingSite && (
          <Link href="/" title={collapsed ? 'Booking site' : undefined} aria-label="Booking site" className={cn(ITEM, collapsed && 'justify-center px-0', IDLE)}>
            <GlobeIcon className="size-[18px] shrink-0" />
            {!collapsed && 'Booking site'}
          </Link>
        )}
      </nav>

      <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
        <button onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-label="Account menu" className={cn('flex w-full items-center gap-2.5 rounded-xl text-left hover:bg-white/10', collapsed ? 'justify-center p-1' : 'bg-white/5 p-2')}>
          {avatar}
          {!collapsed && (
            <>
              {who('text-navy-100/60')}
              <MoreIcon className="size-5 shrink-0" />
            </>
          )}
        </button>
        {menu && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenu(false)} />
            <div className="absolute bottom-0 left-full z-50 ml-4 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 text-navy-950 shadow-popover">
              <div className="mb-1 flex items-center gap-2.5 border-b border-slate-100 px-2 pb-2.5 pt-1.5">
                {avatar}
                {who('text-slate-400')}
              </div>
              {bookingSite && (
                <Link href="/" className={MENU_ITEM}>
                  <GlobeIcon className="size-[18px]" /> Booking site
                </Link>
              )}
              <button onClick={onSignOut} className={MENU_ITEM}>
                <LogoutIcon className="size-[18px]" /> Log out
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
