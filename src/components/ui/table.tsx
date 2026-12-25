import * as React from 'react';
import { cn } from '@/lib/utils';

/** One-line rows under a shaded header. The wrapper scrolls, so a wide table never squeezes its cells. */
const Table = ({ className, wrapperClassName, ...props }: React.ComponentProps<'table'> & { wrapperClassName?: string }) => (
  <div data-slot="table-wrapper" className={cn('w-full overflow-auto', wrapperClassName)}>
    <table data-slot="table" className={cn('w-full text-left text-sm', className)} {...props} />
  </div>
);
const TableHeader = ({ className, ...props }: React.ComponentProps<'thead'>) => <thead data-slot="table-header" className={cn('sticky top-0 bg-slate-50', className)} {...props} />;
const TableBody = ({ className, ...props }: React.ComponentProps<'tbody'>) => <tbody data-slot="table-body" className={cn('divide-y divide-slate-100', className)} {...props} />;
const TableRow = ({ className, ...props }: React.ComponentProps<'tr'>) => <tr data-slot="table-row" className={cn('transition-colors [tbody_&]:hover:bg-slate-50/70', className)} {...props} />;
const TableHead = ({ className, ...props }: React.ComponentProps<'th'>) => <th data-slot="table-head" className={cn('h-11 whitespace-nowrap px-3 font-semibold text-navy-950', className)} {...props} />;
const TableCell = ({ className, ...props }: React.ComponentProps<'td'>) => <td data-slot="table-cell" className={cn('h-12 whitespace-nowrap px-3 text-slate-600', className)} {...props} />;

export { Table, TableHeader, TableBody, TableRow, TableHead, TableCell };
