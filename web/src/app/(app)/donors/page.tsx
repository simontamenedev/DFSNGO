"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { donorsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import type { Donor } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import { useDebounced } from "@/hooks/useDebounce";
import DonorForm from "@/features/donors/DonorForm";
import DonorDetail from "@/features/donors/DonorDetail";

const PAGE_SIZE = 10;
type ModalState =
  | { type: "create" } | { type: "edit"; donor: Donor }
  | { type: "view"; id: string } | { type: "delete"; donor: Donor } | null;

export default function DonorsPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "donors", "create");
  const canUpdate = can(me, "donors", "update");
  const canDelete = can(me, "donors", "delete");

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = tenantsApi.useAll(isPlatform);

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: t.name, label: t.name })) }] : []),
    { kind: "date-range" as const, key: "last_contribution_on", label: "Last contribution" },
  ], [isPlatform, tenants.data]);

  const donors = donorsApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = donorsApi.useRemove();

  const columns: Column<Donor>[] = [
    { header: "Donor", sortKey: "name", cell: (d) => <div><p className="font-medium">{d.name}</p><p className="text-xs text-black/50">{d.email ?? "—"}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (d) => d.tenant_name, hidden: !isPlatform },
    { header: "Type", sortKey: "donor_type", cell: (d) => d.donor_type ?? "—" },
    { header: "Contributions", sortKey: "contribution_count", cell: (d) => d.contribution_count },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Donors"
        subtitle={isPlatform ? "Across every organization" : "Your organization's donors"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add donor</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search donors…" aria-label="Search donors" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={donors.data?.items} total={donors.data?.total ?? 0} page={donors.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={donors.isLoading} fetching={donors.isFetching && !donors.isLoading}
        error={donors.error?.message} empty="No donors match."
        onRowClick={(d) => setModal({ type: "view", id: d.id })}
        actions={(d) => (
          <RowActions
            onView={() => setModal({ type: "view", id: d.id })}
            onEdit={canUpdate ? () => setModal({ type: "edit", donor: d }) : undefined}
            onDelete={canDelete ? () => setModal({ type: "delete", donor: d }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <DonorForm onClose={close} />}
      {modal?.type === "edit" && <DonorForm donor={modal.donor} onClose={close} />}
      {modal?.type === "view" && <DonorDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = donors.data?.items.find((x) => x.id === modal.id);
        if (row) setModal({ type: "edit", donor: row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete donor?"
          message={`“${modal.donor.name}” will be removed. Donors with contributions can’t be deleted.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.donor.id, { onSuccess: close })}
        />
      )}
    </>
  );
}