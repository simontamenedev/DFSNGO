
"use client";

import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { regionsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useDebounced } from "@/hooks/useDebounce";
import { can } from "@/lib/permissions";
import type { Region } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { type Column, DataTable, RowActions } from "@/components/ui/DataTable";
import { inputCls } from "@/components/ui/Field";
import { ConfirmModal } from "@/components/ui/Modal";
import RegionDetail from "@/features/regions/RegionDetail";
import RegionForm from "@/features/regions/RegionForm";

const PAGE_SIZE = 10;

type ModalState =
  | { type: "create" }
  | { type: "edit"; row: Region }
  | { type: "view"; id: string }
  | { type: "delete"; row: Region }
  | null;

type Extra = {
  name_am?: string | null;
  capital?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

export default function RegionsPage() {
  const { data: me } = useMe();

  const canCreate = can(me, "regions", "create");
  const canUpdate = can(me, "regions", "update");
  const canDelete = can(me, "regions", "delete");

  const [q, setQ] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [modal, setModal] = useState<ModalState>(null);

  const search = useDebounced(q);

  const list = regionsApi.useList({
    q: search,
    sort: sort || undefined,
    page,
    page_size: pageSize,
  });

  const remove = regionsApi.useRemove();

  const columns: Column<Region>[] = [
    {
      header: "Code",
      sortKey: "code",
      cell: (r) => (
        <span className="font-mono text-xs">{r.code}</span>
      ),
    },
    {
      header: "Region",
      sortKey: "name",
      cell: (r) => (
        <div>
          <p className="font-medium">{r.name}</p>
          <p className="text-xs text-black/50" lang="am">
            {(r as Extra).name_am ?? ""}
          </p>
        </div>
      ),
    },
    {
      header: "Capital",
      sortKey: "capital",
      cell: (r) => (r as Extra).capital ?? "—",
    },
    {
      header: "Centre",
      cell: (r) => {
        const e = r as Extra;
        return e.latitude != null
          ? `${e.latitude}, ${e.longitude}`
          : "—";
      },
    },
  ];

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  const close = () => setModal(null);

  return (
    <>
      <PageHeader
        title="Regions"
        subtitle="Shared reference data for every organization"
        action={
          canCreate && (
            <Button onClick={() => setModal({ type: "create" })}>
              <Plus className="h-4 w-4" aria-hidden />
              Add region
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/40"
            aria-hidden
          />
          <input
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
            placeholder="Search by name, code or capital…"
            aria-label="Search regions"
            className={`${inputCls} rounded-xl py-2.5 pl-10`}
          />
        </div>
      </div>

      <DataTable
        rows={list.data?.items}
        total={list.data?.total ?? 0}
        page={list.data?.page ?? page}
        pageSize={pageSize}
        onPageChange={setPage}
        sort={sort}
        onSortChange={reset(setSort)}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(1);
        }}
        columns={columns}
        loading={list.isLoading}
        fetching={list.isFetching && !list.isLoading}
        error={list.error?.message}
        empty="No regions match."
        onRowClick={(r) => setModal({ type: "view", id: r.id })}
        actions={(r) => (
          <RowActions
            onView={() => setModal({ type: "view", id: r.id })}
            onEdit={
              canUpdate
                ? () => setModal({ type: "edit", row: r })
                : undefined
            }
            onDelete={
              canDelete
                ? () => setModal({ type: "delete", row: r })
                : undefined
            }
          />
        )}
      />

      {modal?.type === "create" && (
        <RegionForm onClose={close} />
      )}

      {modal?.type === "edit" && (
        <RegionForm region={modal.row} onClose={close} />
      )}

      {modal?.type === "view" && (
        <RegionDetail
          id={modal.id}
          onClose={close}
          onEdit={
            canUpdate
              ? () => {
                  const row = list.data?.items.find(
                    (x) => x.id === modal.id
                  );
                  if (row) {
                    setModal({ type: "edit", row });
                  }
                }
              : undefined
          }
        />
      )}

      {modal?.type === "delete" && (
        <ConfirmModal
          onClose={close}
          title="Delete region?"
          message={`“${modal.row.name}” will be removed. Regions used by programs or users can’t be deleted.`}
          loading={remove.isPending}
          error={remove.error?.message}
          onConfirm={() =>
            remove.mutate(modal.row.id, {
              onSuccess: close,
            })
          }
        />
      )}
    </>
  );
}
