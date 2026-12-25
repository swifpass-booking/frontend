'use client';

import { DayPicker, type DayPickerProps } from 'react-day-picker';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';
import { cn } from '@/lib/utils';

const ICON = { left: ChevronLeftIcon, right: ChevronRightIcon, up: ChevronDownIcon, down: ChevronDownIcon };
const NAV = 'grid size-8 place-items-center rounded-lg text-navy-950 hover:bg-slate-100 disabled:opacity-30';

/** Month grid with month and year dropdowns. Keyboard and screen-reader behaviour comes from react-day-picker. */
export function Calendar({ className, classNames, ...props }: DayPickerProps) {
  return (
    <DayPicker
      captionLayout="dropdown"
      navLayout="around"
      showOutsideDays
      fixedWeeks
      startMonth={new Date(2024, 0)}
      endMonth={new Date(new Date().getFullYear() + 2, 11)}
      className={cn('w-fit p-3 text-sm', className)}
      classNames={{
        months: 'relative',
        month: 'grid grid-cols-[2rem_1fr_2rem] items-center gap-y-2',
        button_previous: NAV,
        month_caption: 'flex justify-center',
        button_next: NAV,
        dropdowns: 'flex gap-2',
        dropdown_root: 'relative rounded-lg border border-slate-200 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/40',
        dropdown: 'absolute inset-0 cursor-pointer opacity-0',
        caption_label: 'flex items-center gap-1 px-2.5 py-1 font-semibold',
        chevron: 'size-4 text-slate-500',
        month_grid: 'col-span-3 border-collapse',
        weekday: 'size-9 text-xs font-medium text-slate-400',
        day: 'p-0 text-center',
        day_button: 'size-9 rounded-lg hover:bg-slate-100 focus-visible:ring-[3px] focus-visible:ring-ring/40 outline-none',
        today: '[&>button]:bg-slate-100 [&>button]:font-bold',
        selected: '[&>button]:!bg-primary [&>button]:!text-white',
        range_middle: '[&>button]:!bg-accent [&>button]:!text-navy-950',
        outside: 'text-slate-300',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation = 'down', className: c }) => {
          const Icon = ICON[orientation];
          return <Icon className={cn('size-4', c)} />;
        },
      }}
      {...props}
    />
  );
}
