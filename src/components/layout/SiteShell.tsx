'use client';

import { usePathname } from 'next/navigation';
import Nav from './Nav';
import Footer from './Footer';

/** Grid: nav, the page (takes all spare height), footer. A short page leaves the footer at the bottom of the window.
 *  The planner is a full-height chat, so it has no footer. */
export default function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const footer = pathname !== '/planner';
  return (
    <div className="grid min-h-screen grid-rows-[auto_1fr_auto] bg-background font-sans text-navy-950">
      <Nav />
      <main className="min-w-0">{children}</main>
      {footer && <Footer />}
    </div>
  );
}
