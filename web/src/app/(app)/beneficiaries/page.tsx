"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { beneficiariesApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import type { Beneficiary } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import BeneficiaryDetail from "@/features/beneficiaries/BeneficiaryDetail";
import BeneficiaryForm from "@/features/beneficiaries/BeneficiaryForm";
import { useDebounced } from "@/hooks/useDebounce";
import { lookupLabel, useLookup } from "@/features/regions/hooks/useLookup";

const PAGE_SIZE = 10;
type ModalState =
  | { type: "create" } | { type: "edit"; row: Beneficiary }
  | { type: "view"; id: string } | { type: "delete"; row: Beneficiary } | null;

export default function BeneficiariesPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "beneficiaries", "create");
  const canUpdate = can(me, "beneficiaries", "update");
  const canDelete = can(me, "beneficiaries", "delete");

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = useLookup("/tenants", { paged: false, enabled: isPlatform });
  const regions = useLookup("/regions", { paged: false });

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: lookupLabel(t), label: lookupLabel(t) })) }] : []),
    { kind: "options" as const, key: "region", label: "Region", options: (regions.data ?? []).map((r) => ({ value: lookupLabel(r), label: lookupLabel(r) })) },
    { kind: "date-range" as const, key: "created_at", label: "Registered" },
  ], [isPlatform, tenants.data, regions.data]);

  const list = beneficiariesApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = beneficiariesApi.useRemove();

  const columns: Column<Beneficiary>[] = [
    { header: "Beneficiary", sortKey: "full_name", cell: (b) => <div><p className="font-medium">{b.full_name}</p><p className="text-xs text-black/50">{b.external_ref}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (b) => b.tenant_name, hidden: !isPlatform },
    { header: "Region", sortKey: "region", cell: (b) => b.region ?? "—" },
    { header: "Household", sortKey: "household_size", cell: (b) => b.household_size ?? "—" },
    { header: "Phone", sortKey: "phone", cell: (b) => b.phone ?? "—" },
    { header: "Payouts", sortKey: "disbursement_count", cell: (b) => b.disbursement_count },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Beneficiaries"
        subtitle={isPlatform ? "Across every organization" : "People your programs support"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Register beneficiary</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search by name, reference, phone or region…" aria-label="Search beneficiaries" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={list.data?.items} total={list.data?.total ?? 0} page={list.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={list.isLoading} fetching={list.isFetching && !list.isLoading}
        error={list.error?.message} empty="No beneficiaries match."
        onRowClick={(b) => setModal({ type: "view", id: b.id })}
        actions={(b) => (
          <RowActions
            onView={() => setModal({ type: "view", id: b.id })}
            onEdit={canUpdate ? () => setModal({ type: "edit", row: b }) : undefined}
            onDelete={canDelete ? () => setModal({ type: "delete", row: b }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <BeneficiaryForm onClose={close} />}
      {modal?.type === "edit" && <BeneficiaryForm beneficiary={modal.row} onClose={close} />}
      {modal?.type === "view" && <BeneficiaryDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = list.data?.items.find((x) => x.id === modal.id);
        if (row) setModal({ type: "edit", row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete beneficiary?"
          message={`“${modal.row.full_name}” will be removed. Beneficiaries with disbursements can’t be deleted.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.row.id, { onSuccess: close })}
        />
      )}
    </>
  );
}