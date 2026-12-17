"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { disbursementsApi, programsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import type { Disbursement } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { fmtDate } from "@/components/ui/Detail";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import { useDebounced } from "@/hooks/useDebounce";
import DisbursementForm from "@/features/disbursements/DisbursementForm";
import DisbursementDetail from "@/features/disbursements/DisbursementDetail";

const PAGE_SIZE = 10;
const STATUSES = ["pending", "approved", "rejected", "disbursed", "failed"];
const STATUS_CLS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800", approved: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-800", disbursed: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-800",
};
const money = (amount: string | number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(amount));

type ModalState =
  | { type: "create" } | { type: "edit"; disbursement: Disbursement }
  | { type: "view"; id: string } | { type: "delete"; disbursement: Disbursement } | null;

export default function DisbursementsPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "disbursements", "create");
  const canUpdate = can(me, "disbursements", "update");
  const canDelete = can(me, "disbursements", "delete");
  // The API only allows changing/deleting pending disbursements.
  const isPending = (d: Disbursement) => d.approval_status === "pending";

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = tenantsApi.useAll(isPlatform);
  const programs = programsApi.useAll(true);

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: t.name, label: t.name })) }] : []),
    { kind: "options" as const, key: "approval_status", label: "Status",
      options: STATUSES.map((s) => ({ value: s, label: s[0]!.toUpperCase() + s.slice(1) })) },
    { kind: "options" as const, key: "program_id", label: "Program",
      options: (programs.data ?? []).map((p) => ({ value: p.id, label: p.name })) },
    { kind: "date-range" as const, key: "scheduled_for", label: "Scheduled for" },
  ], [isPlatform, tenants.data, programs.data]);

  const list = disbursementsApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = disbursementsApi.useRemove();

  const columns: Column<Disbursement>[] = [
    { header: "Beneficiary", sortKey: "beneficiary_name", cell: (d) => <div><p className="font-medium">{d.beneficiary_name}</p><p className="text-xs text-black/50">{d.beneficiary_ref ?? "—"}</p></div> },
    { header: "Program", sortKey: "program_name", cell: (d) => <div><p>{d.program_name}</p><p className="text-xs text-black/50">{d.program_code}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (d) => d.tenant_name, hidden: !isPlatform },
    { header: "Amount", sortKey: "amount", cell: (d) => <span className="font-medium tabular-nums">{money(d.amount, d.currency)}</span> },
    { header: "Status", sortKey: "approval_status", cell: (d) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${STATUS_CLS[d.approval_status] ?? "bg-black/10"}`}>{d.approval_status}</span>
    ) },
    { header: "Scheduled", sortKey: "scheduled_for", cell: (d) => (d.scheduled_for ? fmtDate(d.scheduled_for) : "—") },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Disbursements"
        subtitle={isPlatform ? "Across every organization" : "Payments to your beneficiaries"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add disbursement</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search by beneficiary, program or reference…" aria-label="Search disbursements" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={list.data?.items} total={list.data?.total ?? 0} page={list.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={list.isLoading} fetching={list.isFetching && !list.isLoading}
        error={list.error?.message} empty="No disbursements match."
        onRowClick={(d) => setModal({ type: "view", id: d.id })}
        actions={(d) => (
          <RowActions
            onView={() => setModal({ type: "view", id: d.id })}
            onEdit={canUpdate && isPending(d) ? () => setModal({ type: "edit", disbursement: d }) : undefined}
            onDelete={canDelete && isPending(d) ? () => setModal({ type: "delete", disbursement: d }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <DisbursementForm onClose={close} />}
      {modal?.type === "edit" && <DisbursementForm disbursement={modal.disbursement} onClose={close} />}
      {modal?.type === "view" && <DisbursementDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = list.data?.items.find((x) => x.id === modal.id);
        if (row && isPending(row)) setModal({ type: "edit", disbursement: row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete disbursement?"
          message={`The ${money(modal.disbursement.amount, modal.disbursement.currency)} disbursement to “${modal.disbursement.beneficiary_name}” will be removed. Only pending disbursements that are not yet in the ledger can be deleted.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.disbursement.id, { onSuccess: close })}
        />
      )}
    </>
  );
}