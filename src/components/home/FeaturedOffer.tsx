import { ModeIcon } from '@/components/icons';
import { formatDate, formatMoney } from '@/lib/format';
import type { Offer, SearchCriteria } from '@/types/domain';

/** A "coming up" tile: tapping it runs the search that finds this departure. */
export function FeaturedOffer({ offer: o, onSearch }: { offer: Offer; onSearch: (c: SearchCriteria) => void }) {
  return (
    <button
      onClick={() => onSearch({ mode: o.mode, from: o.origin?.city || '', to: o.destination?.city || '', city: o.venue?.city || '', date: o.departsAt.slice(0, 10), passengers: 1 })}
      className="group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-white text-left shadow-card transition hover:-translate-y-0.5 hover:shadow-popover"
    >
      {/* A stacked sheet peeking out of a tinted tile. */}
      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-[#68c8f8] via-[#0888f8] to-[#0848d8]">
        <div className="absolute inset-x-8 bottom-0 top-4 rotate-2 rounded-t-xl bg-white/40" />
        <div className="absolute inset-x-7 bottom-0 top-6 flex flex-col rounded-t-xl bg-white p-3 transition-transform group-hover:-translate-y-1">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-brand-blue"><ModeIcon mode={o.mode} width={14} height={14} /><span className="truncate">{o.provider.displayName}</span></p>
          <p className="mt-1 line-clamp-2 text-sm font-bold text-navy-950">{o.title}</p>
          <p className="mt-auto text-xs text-slate-400">from <span className="text-base font-extrabold text-navy-950">{formatMoney({ ...o.price, amount: o.price.amount + o.fees.amount })}</span> with fees</p>
        </div>
      </div>
      <div className="flex items-center gap-3 border-t border-border px-4 py-3">
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-navy-950">{o.title}</span>
        <span className="shrink-0 text-xs text-slate-500">{formatDate(o.departsAt)}</span>
      </div>
    </button>
  );
}
