"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { contributionsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useDebounced } from "@/hooks/useDebounce";

import { can } from "@/lib/permissions";
import type { Contribution } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import ContributionDetail from "@/features/contributions/ContributionDetail";
import ContributionForm from "@/features/contributions/ContributionForm";
import { lookupLabel, useLookup } from "@/features/regions/hooks/useLookup";
import { formatDate, formatMoney } from "@/app/lib/format";

const PAGE_SIZE = 10;
const CURRENCIES = ["ETB", "USD", "EUR", "GBP"];
type ModalState =
  | { type: "create" } | { type: "edit"; row: Contribution }
  | { type: "view"; id: string } | { type: "delete"; row: Contribution } | null;

export default function ContributionsPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "contributions", "create");
  const canUpdate = can(me, "contributions", "update");
  const canDelete = can(me, "contributions", "delete");

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = useLookup("/tenants", { paged: false, enabled: isPlatform });
  const donors = useLookup("/donors", { sort: "name" });
  const funds = useLookup("/funds", { paged: false });

  const groups = useMemo<FilterGroup[]>(() => [
    ...(isPlatform ? [{ kind: "options" as const, key: "tenant_name", label: "Organization",
      options: (tenants.data ?? []).map((t) => ({ value: lookupLabel(t), label: lookupLabel(t) })) }] : []),
    { kind: "options" as const, key: "donor_name", label: "Donor", options: (donors.data ?? []).map((d) => ({ value: lookupLabel(d), label: lookupLabel(d) })) },
    { kind: "options" as const, key: "fund_name", label: "Fund", options: (funds.data ?? []).map((f) => ({ value: lookupLabel(f), label: lookupLabel(f) })) },
    { kind: "options" as const, key: "currency", label: "Currency", options: CURRENCIES.map((c) => ({ value: c, label: c })) },
    { kind: "date-range" as const, key: "received_on", label: "Received on" },
  ], [isPlatform, tenants.data, donors.data, funds.data]);

  const list = contributionsApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = contributionsApi.useRemove();

  const columns: Column<Contribution>[] = [
    { header: "Received", sortKey: "received_on", cell: (c) => formatDate(c.received_on) },
    { header: "Donor", sortKey: "donor_name", cell: (c) => <span className="font-medium">{c.donor_name}</span> },
    { header: "Fund", sortKey: "fund_name", cell: (c) => c.fund_name },
    { header: "Amount", sortKey: "amount", cell: (c) => formatMoney(c.amount, c.currency) },
    { header: "Reference", sortKey: "reference", cell: (c) => c.reference ?? "—" },
    { header: "Organization", sortKey: "tenant_name", cell: (c) => c.tenant_name, hidden: !isPlatform },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Contributions"
        subtitle={isPlatform ? "Across every organization" : "Money received into your funds"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Record contribution</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search by donor, fund or reference…" aria-label="Search contributions" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={list.data?.items} total={list.data?.total ?? 0} page={list.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={list.isLoading} fetching={list.isFetching && !list.isLoading}
        error={list.error?.message} empty="No contributions match."
        onRowClick={(c) => setModal({ type: "view", id: c.id })}
        actions={(c) => (
          <RowActions
            onView={() => setModal({ type: "view", id: c.id })}
            onEdit={canUpdate ? () => setModal({ type: "edit", row: c }) : undefined}
            onDelete={canDelete ? () => setModal({ type: "delete", row: c }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <ContributionForm onClose={close} />}
      {modal?.type === "edit" && <ContributionForm contribution={modal.row} onClose={close} />}
      {modal?.type === "view" && <ContributionDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = list.data?.items.find((x) => x.id === modal.id);
        if (row) setModal({ type: "edit", row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete contribution?"
          message={`${formatMoney(modal.row.amount, modal.row.currency)} from “${modal.row.donor_name}” will be removed. Contributions already in the ledger can’t be deleted; post a reversal instead.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.row.id, { onSuccess: close })}
        />
      )}
    </>
  );
}