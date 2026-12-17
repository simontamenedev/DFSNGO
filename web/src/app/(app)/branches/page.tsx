"use client";
// app/(app)/branches/page.tsx
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { branchesApi, regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import type { Branch } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import { useDebounced } from "@/hooks/useDebounce";
import BranchMap from "@/components/ui/BranchMap";
import BranchForm from "@/features/branches/BranchForm";
import BranchDetail from "@/features/branches/BranchDetail";

const PAGE_SIZE = 10;

type ModalState =
  | { type: "create" } | { type: "edit"; branch: Branch }
  | { type: "view"; id: string } | { type: "delete"; branch: Branch } | null;

const ActiveBadge = ({ active }: { active: boolean }) => (
  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${active ? "bg-emerald-100 text-emerald-800" : "bg-black/10 text-black/60"}`}>
    {active ? "Active" : "Inactive"}
  </span>
);

export default function BranchesPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "branches", "create");
  const canUpdate = can(me, "branches", "update");
  const canDelete = can(me, "branches", "delete");
  // The API refuses to delete a branch that has disbursements.
  const isDeletable = (b: Branch) => b.disbursement_count === 0;

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = tenantsApi.useAll(isPlatform);
  const regions = regionsApi.useAll(true);
  const allBranches = branchesApi.useAll(true); // unpaginated, so the map shows every branch, not just this page

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: t.name, label: t.name })) }] : []),
    { kind: "options" as const, key: "region_id", label: "Region",
      options: (regions.data ?? []).map((r) => ({ value: r.id, label: r.name })) },
  ], [isPlatform, tenants.data, regions.data]);

  const list = branchesApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = branchesApi.useRemove();

  const columns: Column<Branch>[] = [
    { header: "Branch", sortKey: "name", cell: (b) => <div><p className="font-medium">{b.name}</p><p className="text-xs text-black/50">{b.code}{b.name_am ? ` · ${b.name_am}` : ""}</p></div> },
    { header: "Region", sortKey: "region_name", cell: (b) => b.region_name },
    { header: "Organization", sortKey: "tenant_name", cell: (b) => b.tenant_name, hidden: !isPlatform },
    { header: "Phone", sortKey: "phone", cell: (b) => b.phone ?? "—" },
    { header: "Disbursements", sortKey: "disbursement_count", cell: (b) => <span className="tabular-nums">{b.disbursement_count}</span> },
    { header: "Status", sortKey: "is_active", cell: (b) => <ActiveBadge active={b.is_active} /> },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Branches"
        subtitle={isPlatform ? "Across every organization" : "Your organization's branch network"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add branch</Button>}
      />

      <BranchMap branches={allBranches.data ?? []} loading={allBranches.isLoading} />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search by name, code, address or region…" aria-label="Search branches" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={list.data?.items} total={list.data?.total ?? 0} page={list.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} sort={sort} onSortChange={reset(setSort)}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
        columns={columns} loading={list.isLoading} fetching={list.isFetching && !list.isLoading}
        error={list.error?.message} empty="No branches match."
        onRowClick={(b) => setModal({ type: "view", id: b.id })}
        actions={(b) => (
          <RowActions
            onView={() => setModal({ type: "view", id: b.id })}
            onEdit={canUpdate ? () => setModal({ type: "edit", branch: b }) : undefined}
            onDelete={canDelete && isDeletable(b) ? () => setModal({ type: "delete", branch: b }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <BranchForm onClose={close} />}
      {modal?.type === "edit" && <BranchForm branch={modal.branch} onClose={close} />}
      {modal?.type === "view" && <BranchDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = list.data?.items.find((x) => x.id === modal.id);
        if (row) setModal({ type: "edit", branch: row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete branch?"
          message={`“${modal.branch.name}” (${modal.branch.code}) will be removed. Branches that have disbursements cannot be deleted.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.branch.id, { onSuccess: close })}
        />
      )}
    </>
  );
}