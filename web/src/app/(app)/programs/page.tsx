"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { programsApi, regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import type { Program } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { fmtDate } from "@/components/ui/Detail";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import ProgramForm from "@/features/programs/ProgramForm";
import ProgramDetail from "@/features/programs/ProgramDetail";
import { useDebounced } from "@/hooks/useDebounce";

const PAGE_SIZE = 10;
type ModalState = { type: "create" } | { type: "edit"; program: Program } | { type: "view"; id: string } | { type: "delete"; program: Program } | null;

export default function ProgramsPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "programs", "create");
  const canUpdate = can(me, "programs", "update");
  const canDelete = can(me, "programs", "delete");

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);

  const regions = regionsApi.useAll(!me?.region_id);   // field officers are already limited to one region by the API
  const tenants = tenantsApi.useAll(isPlatform);

  const groups = useMemo<FilterGroup[]>(() => [
    ...(me?.region_id ? [] : [{ kind: "options" as const, key: "region_id", label: "Region", options: (regions.data ?? []).map((r) => ({ value: r.id, label: r.name })) }]),
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization", options: (tenants.data ?? []).map((t) => ({ value: t.name, label: t.name })) }] : []),
    { kind: "date-range" as const, key: "start_date", label: "Start date" },
  ], [me?.region_id, isPlatform, regions.data, tenants.data]);

  const programs = programsApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = programsApi.useRemove();

  const columns: Column<Program>[] = [
    { header: "Program", sortKey: "name", cell: (p) => <div><p className="font-medium">{p.name}</p><p className="text-xs text-black/50">{p.code}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (p) => p.tenant_name, hidden: !isPlatform },
    { header: "Region", sortKey: "region_name", cell: (p) => p.region_name ?? "—" },
    { header: "Dates", sortKey: "start_date", cell: (p) => (p.start_date ? `${fmtDate(p.start_date)} → ${p.end_date ? fmtDate(p.end_date) : "ongoing"}` : "—") },
  ];

  // Any change to what is being searched resets to the first page.
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Programs"
        subtitle={isPlatform ? "Across every organization" : "Your organization's programs"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add program</Button>}
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search programs…" aria-label="Search programs" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={programs.data?.items}
        total={programs.data?.total ?? 0}
        page={programs.data?.page ?? page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => { setPageSize(n); setPage(1); }}
        sort={sort}
        onSortChange={reset(setSort)}
        columns={columns}
        loading={programs.isLoading}
        fetching={programs.isFetching && !programs.isLoading}
        error={programs.error?.message}
        empty="No programs match."
        onRowClick={(p) => setModal({ type: "view", id: p.id })}
        actions={(p) => (
          <RowActions
            onView={() => setModal({ type: "view", id: p.id })}
            onEdit={canUpdate ? () => setModal({ type: "edit", program: p }) : undefined}
            onDelete={canDelete ? () => setModal({ type: "delete", program: p }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <ProgramForm onClose={close} />}
      {modal?.type === "edit" && <ProgramForm program={modal.program} onClose={close} />}
      {modal?.type === "view" && <ProgramDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        // open the form with the list row; it already carries every editable field
        const row = programs.data?.items.find((x) => x.id === modal.id);
        if (row) setModal({ type: "edit", program: row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close}
          title="Delete program?"
          message={`“${modal.program.name}” will be removed from your lists. Programs with allocations or disbursements can’t be deleted.`}
          loading={remove.isPending}
          error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.program.id, { onSuccess: close })}
        />
      )}
    </>
  );
}