"use client";
// app/(app)/allocations/page.tsx
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { allocationsApi, fundsApi, programsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { APPROVAL_STATUSES, type Allocation } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import { useDebounced } from "@/hooks/useDebounce";
import AllocationForm from "@/features/allocations/AllocationForm";
import AllocationDetail from "@/features/allocations/AllocationDetail";
import StatusBadge from "@/components/ui/StatusBadge (1)";

const PAGE_SIZE = 10;
const num = (a: unknown) => Number(a).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

type ModalState =
  | { type: "create" } | { type: "edit"; allocation: Allocation }
  | { type: "view"; id: string } | { type: "delete"; allocation: Allocation } | null;

export default function AllocationsPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "allocations", "create");
  const canUpdate = can(me, "allocations", "update");
  const canDelete = can(me, "allocations", "delete");
  // The API only allows changing or deleting draft allocations.
  const isDraft = (a: Allocation) => a.approval_status === "draft";

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = tenantsApi.useAll(isPlatform);
  const funds = fundsApi.useAll(true);
  const programs = programsApi.useAll(true);

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: t.name, label: t.name })) }] : []),
    { kind: "options" as const, key: "approval_status", label: "Status",
      options: APPROVAL_STATUSES.map((s) => ({ value: s, label: cap(s) })) },
    { kind: "options" as const, key: "fund_id", label: "Fund",
      options: (funds.data ?? []).map((f) => ({ value: f.id, label: f.name })) },
    { kind: "options" as const, key: "program_id", label: "Program",
      options: (programs.data ?? []).map((p) => ({ value: p.id, label: p.name })) },
  ], [isPlatform, tenants.data, funds.data, programs.data]);

  const list = allocationsApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = allocationsApi.useRemove();

  const columns: Column<Allocation>[] = [
    { header: "Fund", sortKey: "fund_name", cell: (a) => <span className="font-medium">{a.fund_name}</span> },
    { header: "Program", sortKey: "program_name", cell: (a) => <div><p>{a.program_name}</p><p className="text-xs text-black/50">{a.program_code}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (a) => a.tenant_name, hidden: !isPlatform },
    { header: "Amount", sortKey: "amount", cell: (a) => <span className="font-medium tabular-nums">{num(a.amount)}</span> },
    { header: "Status", sortKey: "approval_status", cell: (a) => <StatusBadge status={a.approval_status} /> },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Allocations"
        subtitle={isPlatform ? "Across every organization" : "Budget moved from funds to programs"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add allocation</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search by fund or program…" aria-label="Search allocations" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={list.data?.items} total={list.data?.total ?? 0} page={list.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={list.isLoading} fetching={list.isFetching && !list.isLoading}
        error={list.error?.message} empty="No allocations match."
        onRowClick={(a) => setModal({ type: "view", id: a.id })}
        actions={(a) => (
          <RowActions
            onView={() => setModal({ type: "view", id: a.id })}
            onEdit={canUpdate && isDraft(a) ? () => setModal({ type: "edit", allocation: a }) : undefined}
            onDelete={canDelete && isDraft(a) ? () => setModal({ type: "delete", allocation: a }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <AllocationForm onClose={close} />}
      {modal?.type === "edit" && <AllocationForm allocation={modal.allocation} onClose={close} />}
      {modal?.type === "view" && <AllocationDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = list.data?.items.find((x) => x.id === modal.id);
        if (row && isDraft(row)) setModal({ type: "edit", allocation: row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete allocation?"
          message={`The ${num(modal.allocation.amount)} allocation from “${modal.allocation.fund_name}” to “${modal.allocation.program_name}” will be removed. Only draft allocations that are not yet in the ledger can be deleted.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.allocation.id, { onSuccess: close })}
        />
      )}
    </>
  );
}