"use client";
import clsx from "clsx";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "./ui/Button";

export type Column<T> = { header: string; cell: (row: T) => React.ReactNode; hidden?: boolean; className?: string };

type Props<T> = {
  rows?: T[];
  columns: Column<T>[];
  loading?: boolean;
  empty?: string;
  pageSize?: number;
  /** Provide to show a search box; return the text a row should be matched on. */
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  /** Extra controls on the right of the search box (status filter etc.). */
  toolbar?: React.ReactNode;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  /** Muted note on the left of the footer, e.g. "All actions are audited." */
  footerNote?: React.ReactNode;
};

function pageList(current: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i);
  const out: (number | "…")[] = [0];
  const from = Math.max(1, current - 1), to = Math.min(pages - 2, current + 1);
  if (from > 1) out.push("…");
  for (let i = from; i <= to; i++) out.push(i);
  if (to < pages - 2) out.push("…");
  out.push(pages - 1);
  return out;
}

export function DataTable<T extends { id: string }>({
  rows, columns, loading, empty = "Nothing here yet.", pageSize = 10,
  searchText, searchPlaceholder = "Search…", toolbar, onRowClick, rowClassName, footerNote,
}: Props<T>) {
  const cols = columns.filter((c) => !c.hidden);
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!rows || !q || !searchText) return rows;
    return rows.filter((r) => searchText(r).toLocaleLowerCase().includes(q));
  }, [rows, query, searchText]);

  const total = filtered?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => { if (page >= pages) setPage(pages - 1); }, [page, pages]);
  useEffect(() => { setPage(0); }, [query]);
  const visible = filtered?.slice(page * pageSize, page * pageSize + pageSize);
  const showToolbar = !!searchText || !!toolbar;
  const showFooter = total > pageSize || !!footerNote;

  return (
    <div className="overflow-hidden rounded-2xl border border-black/10 bg-white shadow-sm">
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-5">
          {searchText ? (
            <label className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm focus-within:border-[var(--brand)] sm:max-w-xl">
              <Search className="h-4 w-4 text-black/40" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full bg-transparent outline-none placeholder:text-black/40"
              />
            </label>
          ) : <span />}
          {toolbar}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-y border-black/10 bg-[#f8f6ee] text-xs text-black/50">
            <tr>{cols.map((c, i) => <th key={`${c.header}-${i}`} scope="col" className={`px-6 py-4 font-medium ${c.className ?? ""}`}>{c.header}</th>)}</tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={cols.length} className="px-6 py-8 text-black/50">Loading…</td></tr>}
            {!loading && total === 0 && <tr><td colSpan={cols.length} className="px-6 py-8 text-black/50">{query ? "No matches." : empty}</td></tr>}
            {visible?.map((r) => (
              <tr
                key={r.id}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                onKeyDown={onRowClick ? (e) => { if (e.key === "Enter") onRowClick(r); } : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                className={clsx(
                  "border-t border-black/5 transition-colors",
                  onRowClick && "cursor-pointer hover:bg-black/[0.02] focus-visible:bg-black/[0.03] focus-visible:outline-none",
                  rowClassName?.(r),
                )}
              >
                {cols.map((c, i) => <td key={`${c.header}-${i}`} className={`px-6 py-5 align-middle ${c.className ?? ""}`}>{c.cell(r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showFooter && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 px-6 py-4 text-xs text-black/50">
          <span>{footerNote ?? `${page * pageSize + 1}–${Math.min(total, (page + 1) * pageSize)} of ${total}`}</span>
          {total > pageSize && (
            <nav className="flex items-center gap-1.5" aria-label="Pagination">
              <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              {pageList(page, pages).map((p, i) =>
                p === "…" ? <span key={`e${i}`} className="px-1">…</span> : (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPage(p)}
                    aria-current={p === page ? "page" : undefined}
                    className={clsx(
                      "h-9 min-w-9 rounded-lg border px-2 text-sm",
                      p === page ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-black/10 text-black/60 hover:bg-black/[0.04]",
                    )}
                  >
                    {p + 1}
                  </button>
                ))}
              <Button variant="outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</Button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}