"use client";
import { useEffect, useState } from "react";
import { Button } from "./Button";

type Props = {
  page: number; // starts at 1
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  maxPageSize?: number;
};

/** Number input that applies on Enter or when it loses focus. */
function NumberBox({ label, value, max, onCommit }: { label: string; value: number; max: number; onCommit: (n: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  const commit = () => {
    const n = Math.floor(Number(draft));
    const next = n >= 1 ? Math.min(n, max) : value;
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };

  return (
    <label className="flex items-center gap-2">
      {label}
      <input
        type="number" min={1} max={max} value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); }}
        className="h-9 w-20 rounded-lg border border-black/10 bg-white px-2 text-sm"
      />
    </label>
  );
}

export function Pagination({ page, pageSize, total, onPageChange, onPageSizeChange, maxPageSize = 200 }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);

  // e.g. after deleting the only row on the last page
  useEffect(() => { if (total > 0 && page > pages) onPageChange(pages); }, [page, pages, total, onPageChange]);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-black/60">
      <span>{first}–{last} of {total}</span>
      <NumberBox label="Rows per page" value={pageSize} max={maxPageSize} onCommit={onPageSizeChange} />
      <NumberBox label={`Go to page (of ${pages})`} value={page} max={pages} onCommit={onPageChange} />
      <nav className="flex gap-1.5" aria-label="Pagination">
        <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(1)}>First</Button>
        <Button variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <Button variant="outline" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next</Button>
        <Button variant="outline" disabled={page >= pages} onClick={() => onPageChange(pages)}>Last</Button>
      </nav>
    </div>
  );
}