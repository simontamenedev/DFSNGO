"use client";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { z } from "zod";
import { ledgerApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useDebounced } from "@/hooks/useDebounce";
import { api } from "@/lib/api";
import type { LedgerEntry } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/DetailParts";
import { inputCls } from "@/components/ui/Field";
import LedgerDetail from "@/features/ledger/LedgerDetail";
import { lookupLabel, useLookup } from "@/features/regions/hooks/useLookup";
import { ledgerSummaryRowSchema } from "@/app/lib/schemas.records";
import { formatDateTime, formatMoney, humanize } from "@/app/lib/format";

const PAGE_SIZE = 10;
const summarySchema = z.array(ledgerSummaryRowSchema);

/** Query string from whatever filtersToParams returns (string, string[] or number values). */
function toQs(params: Record<string, unknown>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, String(x)));
    else sp.set(k, String(v));
  }
  return sp.toString();
}

export default function LedgerPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [viewId, setViewId] = useState<string | null>(null);
  const search = useDebounced(q);

  const tenants = useLookup("/tenants", { paged: false, enabled: isPlatform });
  const funds = useLookup("/funds", { paged: false });
  const programs = useLookup("/programs", { sort: "name" });
  // Entry types and currencies actually present, so the filter never offers an empty choice.
  const present = useQuery({ queryKey: ["ledger", "summary", "all"], queryFn: () => api<unknown>("/ledger/summary", { schema: summarySchema }) as Promise<z.infer<typeof summarySchema>> });
  const types = [...new Set(present.data?.map((r) => r.entry_type) ?? [])];
  const currencies = [...new Set(present.data?.map((r) => r.currency) ?? [])];

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: lookupLabel(t), label: lookupLabel(t) })) }] : []),
    { kind: "options" as const, key: "entry_type", label: "Type", options: types.map((t) => ({ value: t, label: humanize(t) })) },
    { kind: "options" as const, key: "currency", label: "Currency", options: currencies.map((c) => ({ value: c, label: c })) },
    { kind: "options" as const, key: "fund_name", label: "Fund", options: (funds.data ?? []).map((f) => ({ value: lookupLabel(f), label: lookupLabel(f) })) },
    { kind: "options" as const, key: "program_name", label: "Program", options: (programs.data ?? []).map((p) => ({ value: lookupLabel(p), label: lookupLabel(p) })) },
    { kind: "date-range" as const, key: "created_at", label: "Posted" },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [isPlatform, tenants.data, funds.data, programs.data, present.data]);

  const filterParams = filtersToParams(groups, filters);
  const list = ledgerApi.useList({ q: search, sort: sort || undefined, page, page_size: pageSize, filters: filterParams });

  // Totals for exactly what the table is showing (same search + filters, no paging).
  const summaryQs = toQs({ q: search, ...(filterParams as Record<string, unknown>) });
  const summary = useQuery({
    queryKey: ["ledger", "summary", summaryQs],
    queryFn: () => api<unknown>(`/ledger/summary?${summaryQs}`, { schema: summarySchema }) as Promise<z.infer<typeof summarySchema>>,
  });

  const columns: Column<LedgerEntry>[] = [
    { header: "Posted", sortKey: "created_at", cell: (e) => formatDateTime(e.created_at) },
    { header: "Type", sortKey: "entry_type", cell: (e) => <StatusBadge value={e.entry_type} /> },
    { header: "Amount", sortKey: "amount", cell: (e) => <span className="font-medium">{formatMoney(e.amount, e.currency)}</span> },
    { header: "Fund", sortKey: "fund_name", cell: (e) => e.fund_name ?? "—" },
    { header: "Program", sortKey: "program_name", cell: (e) => e.program_name ?? "—" },
    { header: "Organization", sortKey: "tenant_name", cell: (e) => e.tenant_name, hidden: !isPlatform },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <>
      <PageHeader title="Ledger" subtitle="Every money movement, append-only. Mistakes are corrected with a reversal." />

      {!!summary.data?.length && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {summary.data.map((s) => (
            <div key={`${s.entry_type}-${s.currency}`} className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-xs text-black/55">{humanize(s.entry_type)}</p>
              <p className="mt-1 text-xl font-semibold">{formatMoney(s.total, s.currency)}</p>
              <p className="text-xs text-black/50">{s.count} entr{s.count === 1 ? "y" : "ies"}</p>
            </div>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search by fund or program…" aria-label="Search ledger" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={list.data?.items} total={list.data?.total ?? 0} page={list.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={list.isLoading} fetching={list.isFetching && !list.isLoading}
        error={list.error?.message} empty="No ledger entries match."
        onRowClick={(e) => setViewId(e.id)}
        actions={(e) => <RowActions onView={() => setViewId(e.id)} />}
      />

      {viewId && <LedgerDetail id={viewId} onClose={() => setViewId(null)} />}
    </>
  );
}