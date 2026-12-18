import { Button } from '@/components/ui/button';
import { ModeIcon } from '@/components/icons';
import { PILLS } from '@/lib/offers';
import { useT } from '@/context/LangContext';
import { cn } from '@/lib/utils';
import type { TravelMode } from '@/types/domain';

/** The row of trip kinds (flights, buses ...). `outlined` draws the idle chips with a border. */
export function ModeChips({ value, international = false, onPick, highlight = true, outlined = false, className }: { value: TravelMode; international?: boolean; onPick: (m: TravelMode, international?: boolean) => void; highlight?: boolean; outlined?: boolean; className?: string }) {
  const t = useT();
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {PILLS.map((m) => {
        const active = highlight && value === m.key && !!m.international === international;
        return (
        <Button
          key={m.label}
          type="button"
          size="sm"
          variant={active ? 'default' : 'ghost'}
          onClick={() => onPick(m.key, m.international)}
          className={cn('h-9 px-3.5 text-sm font-semibold text-navy-700', active && 'text-white', outlined && 'shrink-0 gap-1.5 px-2 text-[13px] lg:px-3.5 lg:text-sm', outlined && !active && 'border border-glass-border bg-glass text-white hover:bg-white/35 hover:text-white')}
        >
          <ModeIcon mode={m.key} className="size-4" width={16} height={16} />
          {t(m.label)}
        </Button>
        );
      })}
    </div>
  );
}
