"use client";
import clsx from "clsx";
import { ChevronDown, ChevronUp, ChevronsUpDown, Eye, Pencil, Trash2 } from "lucide-react";
import { Button } from "./Button";
import { Pagination } from "./Pagination";

export type Column<T> = {
  header: string;
  cell: (row: T) => React.ReactNode;
  /** API field name; makes the header sortable (must be in the endpoint's SearchSpec.fields). */
  sortKey?: string;
  hidden?: boolean;
  className?: string;
};

type Props<T> = {
  rows?: T[];
  columns: Column<T>[];
  /** First load (no data yet). */
  loading?: boolean;
  /** Re-fetching with data already on screen: rows dim instead of flashing a spinner. */
  fetching?: boolean;
  error?: string;
  empty?: React.ReactNode;
  page: number;      // 1-based, from the API
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  /** Provide to get the full pager (page jump and rows per page). */
  onPageSizeChange?: (size: number) => void;
  sort?: string;     // "name" | "-name" | ""
  onSortChange?: (sort: string) => void;
  onRowClick?: (row: T) => void;
  /** Rendered in a trailing column, e.g. <RowActions .../> */
  actions?: (row: T) => React.ReactNode;
};

/** Server-driven table: it only renders what the API returned and reports page/sort changes. */
export function DataTable<T extends { id: string }>({
  rows, columns, loading, fetching, error, empty = "Nothing here yet.",
  page, pageSize, total, onPageChange, onPageSizeChange, sort = "", onSortChange, onRowClick, actions,
}: Props<T>) {
  const cols = columns.filter((c) => !c.hidden);
  const span = cols.length + (actions ? 1 : 0) + 1; // +1 for the # column
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const nextSort = (key: string) => (sort === key ? `-${key}` : sort === `-${key}` ? "" : key);
  const dir = (key: string) => (sort === key ? "ascending" : sort === `-${key}` ? "descending" : "none");

  return (
    <div className="overflow-hidden rounded-xl border border-black/10 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-black/10 bg-black/[0.02] text-xs uppercase tracking-wide text-black/55">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">#</th>
              {cols.map((c, i) => (
                <th key={`${c.header}-${i}`} scope="col" aria-sort={c.sortKey ? dir(c.sortKey) : undefined} className={clsx("px-4 py-3 font-medium", c.className)}>
                  {c.sortKey && onSortChange ? (
                    <button onClick={() => onSortChange(nextSort(c.sortKey!))} className="inline-flex items-center gap-1 uppercase hover:text-black">
                      {c.header}
                      {dir(c.sortKey) === "ascending" ? <ChevronUp className="h-3.5 w-3.5" aria-hidden />
                        : dir(c.sortKey) === "descending" ? <ChevronDown className="h-3.5 w-3.5" aria-hidden />
                        : <ChevronsUpDown className="h-3.5 w-3.5 opacity-40" aria-hidden />}
                    </button>
                  ) : c.header}
                </th>
              ))}
              {actions && <th scope="col" className="px-4 py-3 text-right font-medium">Actions</th>}
            </tr>
          </thead>
          <tbody className={clsx("transition-opacity", fetching && "opacity-60")}>
            {loading && Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="border-t border-black/5">
                {Array.from({ length: span }, (_, j) => <td key={j} className="px-4 py-4"><div className="h-4 animate-pulse rounded bg-black/[0.07]" /></td>)}
              </tr>
            ))}
            {!loading && error && <tr><td colSpan={span} className="px-4 py-8 text-center text-red-700" role="alert">{error}</td></tr>}
            {!loading && !error && rows?.length === 0 && <tr><td colSpan={span} className="px-4 py-10 text-center text-black/50">{empty}</td></tr>}
            {!loading && rows?.map((r, rowIndex) => (
              <tr
                key={r.id}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={clsx("border-t border-black/5", onRowClick && "cursor-pointer hover:bg-black/[0.025]")}
              >
                <td className="px-4 py-3.5 align-middle tabular-nums text-black/50">{(page - 1) * pageSize + rowIndex + 1}</td>
                {cols.map((c, i) => <td key={`${c.header}-${i}`} className={clsx("px-4 py-3.5 align-middle", c.className)}>{c.cell(r)}</td>)}
                {actions && <td className="px-4 py-2 text-right" onClick={(e) => e.stopPropagation()}>{actions(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (onPageSizeChange ? (
        <div className="border-t border-black/10 px-4 pb-3">
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />
        </div>
      ) : (
        <div className="flex items-center justify-between border-t border-black/10 px-4 py-2.5 text-sm text-black/60">
          <span aria-live="polite">{(page - 1) * pageSize + 1}–{Math.min(total, page * pageSize)} of {total}</span>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline">Page {page} of {pages}</span>
              <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
              <Button variant="outline" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next</Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** View / edit / delete icons; pass only the handlers the user is allowed to use. */
export function RowActions({ onView, onEdit, onDelete }: { onView?: () => void; onEdit?: () => void; onDelete?: () => void }) {
  const base = "rounded-lg p-2 text-black/50 transition hover:bg-black/5";
  return (
    <div className="inline-flex items-center gap-1">
      {onView && <button className={clsx(base, "hover:text-black")} onClick={onView} aria-label="View details" title="View"><Eye className="h-[18px] w-[18px]" /></button>}
      {onEdit && <button className={clsx(base, "hover:text-black")} onClick={onEdit} aria-label="Edit" title="Edit"><Pencil className="h-[18px] w-[18px]" /></button>}
      {onDelete && <button className={clsx(base, "hover:bg-red-50 hover:text-red-600")} onClick={onDelete} aria-label="Delete" title="Delete"><Trash2 className="h-[18px] w-[18px]" /></button>}
    </div>
  );
}