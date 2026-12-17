"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronDown, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usersApi } from "@/hooks/resources";
import { useDebounced } from "@/hooks/useDebounce";
import { ROLE_LABEL } from "@/lib/permissions";
import type { ManagedUser } from "@/lib/schemas";
import { inputCls } from "@/components/ui/Field";
import { Pagination } from "@/components/ui/Pagination";

type Props = {
  selected?: ManagedUser;
  value: string | null;
  onSelect: (id: string | null) => void;
};

export default function UserPicker({ selected, value, onSelect }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sortKey, setSortKey] = useState("full_name");
  const [desc, setDesc] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const search = useDebounced(q);
  const box = useRef<HTMLDivElement>(null);

  const users = usersApi.useList({
    q: search, sort: desc ? `-${sortKey}` : sortKey, page, page_size: pageSize,
  });

  // close when clicking outside
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const pick = (id: string | null) => { onSelect(id); setOpen(false); };

  const label = !value ? "Choose a user…"
    : selected ? `${selected.full_name} · ${ROLE_LABEL[selected.role]}`
    : "Loading…";

  return (
    <div ref={box} className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <p className="mb-1 text-sm font-medium">User</p>
      <button
        type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className={`${inputCls} flex items-center justify-between text-left`}
      >
        <span>{label}</span>
        <ChevronDown className="h-4 w-4 text-black/40" aria-hidden />
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-black/10 bg-white p-3 shadow-lg">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
              <input
                autoFocus value={q} aria-label="Search users" placeholder="Search users…"
                onChange={(e) => { setQ(e.target.value); setPage(1); }}
                className={`${inputCls} pl-9`}
              />
            </div>
            <select
              aria-label="Sort by" value={sortKey}
              onChange={(e) => { setSortKey(e.target.value); setPage(1); }}
              className="rounded-lg border border-black/10 bg-white px-2 text-sm"
            >
              <option value="full_name">Name</option>
              <option value="role">Role</option>
            </select>
            <button
              type="button" onClick={() => { setDesc(!desc); setPage(1); }}
              className="inline-flex items-center gap-1 rounded-lg border border-black/10 px-3 py-2 text-sm"
            >
              {desc ? <ArrowDown className="h-4 w-4" aria-hidden /> : <ArrowUp className="h-4 w-4" aria-hidden />}
              {desc ? "Desc" : "Asc"}
            </button>
          </div>

          <ul className="mt-2 max-h-64 overflow-y-auto">
            {users.isLoading && <li className="p-3 text-sm text-black/50">Loading…</li>}
            {users.error && <li role="alert" className="p-3 text-sm text-red-700">{users.error.message}</li>}
            {users.data?.items.length === 0 && <li className="p-3 text-sm text-black/50">No users match.</li>}
            {users.data?.items.map((u, i) => {
              const fixed = u.role === "platform_admin";
              return (
                <li key={u.id}>
                  <button
                    type="button" disabled={fixed} onClick={() => pick(u.id)}
                    className={clsx(
                      "flex w-full gap-3 rounded-lg px-3 py-2 text-left text-sm",
                      u.id === value && "bg-black/5",
                      fixed ? "cursor-not-allowed opacity-50" : "hover:bg-black/5",
                    )}
                  >
                    <span className="w-8 tabular-nums text-black/40">{(page - 1) * pageSize + i + 1}</span>
                    <span className="flex-1">
                      <span className="block font-medium">{u.full_name}</span>
                      <span className="block text-xs text-black/50">{u.email}</span>
                    </span>
                    <span className="text-xs text-black/50">{ROLE_LABEL[u.role]}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <Pagination
            page={page} pageSize={pageSize} total={users.data?.total ?? 0}
            onPageChange={setPage}
            onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
          />
          {value && <button type="button" onClick={() => pick(null)} className="mt-2 text-xs underline">Clear selection</button>}
        </div>
      )}
    </div>
  );
}