'use client';

import { useState } from 'react';
import { Popover } from 'radix-ui';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon } from '@/components/icons';

export interface DayRange {
  from: Date;
  to?: Date;
}

const short = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** One button that opens the calendar. First click picks a day, a second click stretches it into a range. */
export function DateRangePicker({ value, onChange }: { value: DayRange; onChange: (range: DayRange) => void }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(value.from);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button variant="outline" className="font-medium">
          <CalendarIcon />
          {short(value.from)}
          {value.to && ` – ${short(value.to)}`}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className="z-50 rounded-2xl border border-slate-200 bg-white text-navy-950 shadow-popover">
          <Calendar
            mode="range"
            month={month}
            onMonthChange={setMonth}
            selected={{ from: value.from, to: value.to ?? value.from }}
            onSelect={(_, day) => {
              // With one day picked, a later click ends the range; otherwise a click starts again.
              if (!value.to && day > value.from) {
                onChange({ from: value.from, to: day });
                setOpen(false);
              } else onChange({ from: day });
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
