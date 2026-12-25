'use client';

import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface Column<T> {
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Applied to the header and the cells, e.g. `text-right`. */
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  pageSize?: number;
  /** A change (new search or filter) goes back to the first page. */
  resetKey?: string;
  /** Set when the server pages: `rows` is then just the current page. */
  server?: { total: number; page: number; onPage: (page: number) => void };
  className?: string;
  wrapperClassName?: string;
}

/** The app's one table: columns in, rows out, with pages. */
export function DataTable<T>({ columns, rows, rowKey, empty = 'Nothing to show.', pageSize = 10, resetKey = '', server, className, wrapperClassName }: DataTableProps<T>) {
  const [own, setOwn] = useState({ key: resetKey, page: 1 });
  const total = server?.total ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = server?.page ?? Math.min(own.key === resetKey ? own.page : 1, pages);
  const go = server?.onPage ?? ((next: number) => setOwn({ key: resetKey, page: next }));
  const shown = server ? rows : rows.slice((page - 1) * pageSize, page * pageSize);

  if (!rows.length) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <>
      <Table className={className} wrapperClassName={wrapperClassName}>
        <TableHeader>
          <TableRow>
            {columns.map((c, i) => (
              <TableHead key={i} className={c.className}>{c.header}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((row) => (
            <TableRow key={rowKey(row)}>
              {columns.map((c, i) => (
                <TableCell key={i} className={c.className}>{c.cell(row)}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm text-slate-500">
        <span>{total} results · page {page} of {pages}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</Button>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => go(page + 1)}>Next</Button>
        </div>
      </div>
    </>
  );
}
