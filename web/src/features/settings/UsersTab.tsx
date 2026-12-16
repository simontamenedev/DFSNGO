"use client";
import { Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { tenantsApi, usersApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { can, ROLE_LABEL } from "@/lib/permissions";
import type { ManagedUser } from "@/lib/schemas";
import AdvancedFilter, { type FilterGroup, type FilterState, filtersToParams } from "@/components/ui/AdvancedFilter";
import { Button } from "@/components/ui/Button";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { fmtDateTime } from "@/components/ui/Detail";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import { useDebounced } from "@/hooks/useDebounce";
import UserForm from "./UserForm";
import ResetPasswordModal from "./ResetPasswordModal";


const PAGE_SIZE = 10;
type ModalState =
  | { type: "create" } | { type: "edit"; user: ManagedUser }
  | { type: "reset"; user: ManagedUser } | { type: "delete"; user: ManagedUser } | null;

const linkBtn = "rounded-lg px-2 py-1 text-xs font-medium text-black/70 hover:bg-black/5";

export default function UsersTab({ onManagePermissions }: { onManagePermissions: (id: string) => void }) {
  const { data: me } = useMe();
  // Users without a tenant see every organization's users, so they get the organization filter and column.
  const noTenant = !!me && me.tenant_id == null;
  const canCreate = can(me, "users", "create");
  const canUpdate = can(me, "users", "update");
  const canDelete = can(me, "users", "delete");

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<FilterState>({});
  const [modal, setModal] = useState<ModalState>(null);
  const search = useDebounced(q);
  const tenants = tenantsApi.useAll(noTenant);

  const groups = useMemo<FilterGroup[]>(() => [
    { kind: "options" as const, key: "role", label: "Role", options: Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label })) },
    ...(noTenant ? [{ kind: "options" as const, key: "tenant_name", label: "Organization", options: (tenants.data ?? []).map((t) => ({ value: t.name, label: t.name })) }] : []),
  ], [noTenant, tenants.data]);

  const users = usersApi.useList({ q: search, sort: sort || undefined, page, page_size: PAGE_SIZE, filters: filtersToParams(groups, filters) });
  const remove = usersApi.useRemove();

  const columns: Column<ManagedUser>[] = [
    { header: "User", sortKey: "full_name", cell: (u) => <div><p className="font-medium">{u.full_name}</p><p className="text-xs text-black/50">{u.email}</p></div> },
    { header: "Organization", sortKey: "tenant_name", cell: (u) => u.tenant_name ?? "—", hidden: !noTenant },
    { header: "Role", sortKey: "role", cell: (u) => ROLE_LABEL[u.role] },
    { header: "Region", sortKey: "region_name", cell: (u) => u.region_name ?? "—" },
    { header: "Status", sortKey: "status", cell: (u) => <span className={u.status === "active" ? "text-green-700" : "text-black/50"}>{u.status}</span> },
    { header: "Last login", sortKey: "last_login_at", cell: (u) => fmtDateTime(u.last_login_at) },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const close = () => setModal(null);

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40" aria-hidden />
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search users…" aria-label="Search users" className={`${inputCls} rounded-xl py-2.5 pl-10`} />
        </div>
        <AdvancedFilter groups={groups} value={filters} onChange={reset(setFilters)} />
        {canCreate && <Button onClick={() => setModal({ type: "create" })}><Plus className="h-4 w-4" aria-hidden />Add user</Button>}
      </div>

      <DataTable
        rows={users.data?.items} total={users.data?.total ?? 0} page={users.data?.page ?? page}
        pageSize={PAGE_SIZE} onPageChange={setPage} sort={sort} onSortChange={reset(setSort)}
        columns={columns} loading={users.isLoading} fetching={users.isFetching && !users.isLoading}
        error={users.error?.message} empty="No users match."
        actions={(u) => (
          <div className="flex items-center gap-1">
            {canUpdate && u.role !== "platform_admin" && <button className={linkBtn} onClick={() => onManagePermissions(u.id)}>Permissions</button>}
            {canUpdate && <button className={linkBtn} onClick={() => setModal({ type: "reset", user: u })}>Reset password</button>}
            <RowActions
              onEdit={canUpdate ? () => setModal({ type: "edit", user: u }) : undefined}
              onDelete={canDelete && u.id !== me?.id ? () => setModal({ type: "delete", user: u }) : undefined}
            />
          </div>
        )}
      />

      {modal?.type === "create" && <UserForm onClose={close} />}
      {modal?.type === "edit" && <UserForm user={modal.user} onClose={close} />}
      {modal?.type === "reset" && <ResetPasswordModal user={modal.user} onClose={close} />}
      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close} title="Delete user?"
          message={`“${modal.user.full_name}” will lose access immediately.`}
          loading={remove.isPending} error={remove.error?.message}
          onConfirm={() => remove.mutate(modal.user.id, { onSuccess: close })}
        />
      )}
    </>
  );
}