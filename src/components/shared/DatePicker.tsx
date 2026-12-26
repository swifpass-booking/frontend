'use client';

import { useState } from 'react';
import { Popover } from 'radix-ui';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon } from '@/components/icons';
import { cn } from '@/lib/utils';

const toDate = (iso: string) => (iso ? new Date(`${iso}T00:00`) : undefined);

/** One day, as the same "YYYY-MM-DD" text a date input gives, picked from our calendar. */
export function DatePicker({ id, value, onChange, startMonth, endMonth, className }: {
  id?: string; value: string; onChange: (iso: string) => void; startMonth?: Date; endMonth?: Date; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const picked = toDate(value);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          id={id}
          className={cn('flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-input bg-slate-50 px-4 text-left text-sm font-medium text-foreground outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20', className)}
        >
          <span className={cn('truncate', !picked && 'text-slate-400')}>
            {picked ? picked.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Select date'}
          </span>
          <CalendarIcon className="size-4 shrink-0 text-slate-500" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className="z-50 rounded-2xl border border-slate-200 bg-white text-navy-950 shadow-popover">
          <Calendar
            mode="single"
            required
            autoFocus
            selected={picked}
            defaultMonth={picked}
            {...(startMonth && { startMonth })}
            {...(endMonth && { endMonth })}
            onSelect={(day: Date) => {
              onChange(day.toLocaleDateString('en-CA'));
              setOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
