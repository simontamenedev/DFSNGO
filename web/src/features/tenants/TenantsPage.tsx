
"use client";

import { Plus, Search } from "lucide-react";
import { useMemo, useState, useEffect } from "react";
import { tenantsApi } from "@/hooks/resources";
import type { Tenant } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import TenantForm from "./TenantForm";

const PAGE_SIZE = 10;

type ModalState =
  | { type: "create" }
  | { type: "edit"; tenant: Tenant }
  | { type: "delete"; tenant: Tenant }
  | null;

export default function TenantsPage() {
  const tenants = tenantsApi.useAll();
  const remove = tenantsApi.useRemove();

  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [modal, setModal] = useState<ModalState>(null);

  // Local search because the endpoint returns a plain list.
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();

    return (tenants.data ?? []).filter((t) =>
      !s ||
      [t.name, t.slug, t.country, t.contact_email].some(
        (v) => v?.toLowerCase().includes(s)
      )
    );
  }, [tenants.data, q]);

  // Keep the current page valid when records are deleted or filtered.
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const rows = filtered.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  const columns: Column<Tenant>[] = [
    {
      header: "Organization",
      cell: (t) => (
        <div>
          <p className="font-medium">{t.name}</p>
          <p className="text-xs text-black/50">{t.slug}</p>
        </div>
      ),
    },
    { header: "Currency", cell: (t) => t.default_currency },
    { header: "Country", cell: (t) => t.country ?? "—" },
    { header: "Contact", cell: (t) => t.contact_email ?? "—" },
  ];

  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Organizations"
        subtitle="Every NGO on the platform"
        action={
          <Button onClick={() => setModal({ type: "create" })}>
            <Plus className="h-4 w-4" aria-hidden />
            Add organization
          </Button>
        }
      />

      <div className="relative mb-4 min-w-60">
        <Search
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40"
          aria-hidden
        />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search organizations…"
          aria-label="Search organizations"
          className={`${inputCls} rounded-xl py-2.5 pl-10`}
        />
      </div>

      <DataTable
        rows={rows}
        total={filtered.length}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(1);
        }}
        sort=""
        onSortChange={() => {}}
        columns={columns}
        loading={tenants.isLoading}
        fetching={false}
        error={tenants.error?.message}
        empty="No organizations match."
        actions={(t) => (
          <RowActions
            onEdit={() => setModal({ type: "edit", tenant: t })}
            onDelete={() => setModal({ type: "delete", tenant: t })}
          />
        )}
      />

      {modal?.type === "create" && (
        <TenantForm onClose={close} />
      )}

      {modal?.type === "edit" && (
        <TenantForm tenant={modal.tenant} onClose={close} />
      )}

      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close}
          title="Delete organization?"
          message={`“${modal.tenant.name}” will be removed. Organizations that still have users can’t be deleted.`}
          loading={remove.isPending}
          error={remove.error?.message}
          onConfirm={() =>
            remove.mutate(modal.tenant.id, {
              onSuccess: close,
            })
          }
        />
      )}
    </>
  );
}
