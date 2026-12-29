import Link from 'next/link';
import { cn } from '@/lib/utils';

export function Logo({ className, size = 40, href = '/' }: { className?: string; size?: number; href?: string | null }) {
  const inner = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.png" alt="Swiftpass" width={size} height={size} className="rounded-lg bg-white object-contain p-0.5" />
    </>
  );
  const cls = cn('flex items-center', className);
  return href ? <Link href={href} className={cls}>{inner}</Link> : <span className={cls}>{inner}</span>;
}
