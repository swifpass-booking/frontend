'use client';

import Link from 'next/link';
import { Logo } from '@/components/shared/Logo';
import { useAuth } from '@/context/AuthContext';
import { useT } from '@/context/LangContext';

const COLUMNS = [
  { title: 'Explore', links: [['/#trips', 'Popular trips'], ['/#destinations', 'Destinations'], ['/planner', 'AI planner']] },
  { title: 'Support', links: [['/tickets', 'My tickets'], ['/#faq', 'FAQ'], ['/#about', 'About']] },
];

export default function Footer() {
  const t = useT();
  const { user } = useAuth();
  return (
    <footer className="bg-navy-950 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-[2fr_1fr_1fr] sm:px-6">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-white/60">{t('Flights, buses, hotels and event tickets in one booking.')}</p>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={t(c.title)} className="flex flex-col items-start gap-2 text-sm text-white/60">
            <p className="mb-1 font-medium text-white">{t(c.title)}</p>
            {c.links.filter(([href]) => user || href !== '/tickets').map(([href, label]) => <Link key={href} href={href} className="hover:text-white">{t(label)}</Link>)}
          </nav>
        ))}
      </div>
      <p className="border-t border-white/10 px-4 py-5 text-center text-xs text-white/40">{t('Swiftpass — prototype booking console. Prices and inventory are seed data, not live.')}</p>
    </footer>
  );
}
