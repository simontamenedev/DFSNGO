"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { fundsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can } from "@/lib/permissions";
import { FUND_TYPES, type Fund } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import { useDebounced } from "@/hooks/useDebounce";
import FundForm from "@/features/funds/FundForm";
import FundDetail from "@/features/funds/FundDetail";

const PAGE_SIZE = 10;
const label = (s?: string | null) => (s ? s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : "—");

type ModalState =
  | { type: "create" } | { type: "edit"; fund: Fund }
  | { type: "view"; id: string } | { type: "delete"; fund: Fund } | null;

export default function FundsPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const canCreate = can(me, "funds", "create");
  const canUpdate = can(me, "funds", "update");
  const canDelete = can(me, "funds", "delete");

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
    { kind: "options" as const, key: "fund_type", label: "Type",
      options: FUND_TYPES.map((t) => ({ value: t, label: label(t) })) },
  ], [isPlatform, tenants.data]);

  const funds = fundsApi.useList({
    q: search, sort: sort || undefined, page, page_size: pageSize, filters: filtersToParams(groups, filters),
  });
  const remove = fundsApi.useRemove();

  const columns: Column<Fund>[] = [
    { header: "Fund", sortKey: "name", cell: (f) => <div><p className="font-medium">{f.name}</p><p className="text-xs text-black/50">{f.code}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (f) => f.tenant_name, hidden: !isPlatform },
    { header: "Type", sortKey: "fund_type", cell: (f) => label(f.fund_type) },
    { header: "Currency", sortKey: "currency", cell: (f) => f.currency },
    { header: "Contributions", sortKey: "contribution_count", cell: (f) => f.contribution_count },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Funds"
        subtitle={isPlatform ? "Across every organization" : "Your organization's funds"}
        action={canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add fund</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search funds…" aria-label="Search funds" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
      </div>

      <DataTable
        rows={funds.data?.items} total={funds.data?.total ?? 0} page={funds.data?.page ?? page}
        pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={funds.isLoading} fetching={funds.isFetching && !funds.isLoading}
        error={funds.error?.message} empty="No funds match."
        onRowClick={(f) => setModal({ type: "view", id: f.id })}
        actions={(f) => (
          <RowActions
            onView={() => setModal({ type: "view", id: f.id })}
            onEdit={canUpdate ? () => setModal({ type: "edit", fund: f }) : undefined}
            onDelete={canDelete ? () => setModal({ type: "delete", fund: f }) : undefined}
          />
        )}
      />

      {modal?.type === "create" && <FundForm onClose={close} />}
      {modal?.type === "edit" && <FundForm fund={modal.fund} onClose={close} />}
      {modal?.type === "view" && <FundDetail id={modal.id} onClose={close} onEdit={canUpdate ? () => {
        const row = funds.data?.items.find((x) => x.id === modal.id);
        if (row) setModal({ type: "edit", fund: row });
      } : undefined} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete fund?"
          message={`“${modal.fund.name}” will be removed. Funds with contributions or allocations can’t be deleted.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.fund.id, { onSuccess: close })}
        />
      )}
    </>
  );
}