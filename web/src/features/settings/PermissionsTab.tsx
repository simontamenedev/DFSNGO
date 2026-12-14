"use client";
import { useEffect, useState } from "react";
import { type Perms, usePermissionCatalog, useResetPermissions, useSavePermissions } from "@/hooks/account";
import { usersApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { ROLE_LABEL } from "@/lib/permissions";
import type { ManagedUser } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { Field, inputCls } from "@/components/ui/Field";
import { Note } from "@/components/ui/Detail";
import PermissionMatrix from "./PermissionMatrix";

type Detail = ManagedUser & { permissions?: Perms };

export default function PermissionsTab({ userId, onSelect }: { userId: string | null; onSelect: (id: string | null) => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const catalog = usePermissionCatalog();
  const users = usersApi.useList({ page: 1, page_size: 100 });
  const one = usersApi.useOne(userId ?? "", undefined);   // make sure useOne is skipped when id is empty (see note)
  const save = useSavePermissions();
  const resetDefaults = useResetPermissions();

  const target = (userId ? (one.data as Detail | undefined) : undefined);
  const [draft, setDraft] = useState<Perms>({});
  useEffect(() => { setDraft(target?.permissions ?? {}); }, [target?.id, target?.permissions]);

  const fixed = target?.role === "platform_admin";
  const dirty = JSON.stringify(draft) !== JSON.stringify(target?.permissions ?? {});

  return (
    <div className="max-w-4xl space-y-5">
      <Field label="User">
        <select className={inputCls} value={userId ?? ""} onChange={(e) => onSelect(e.target.value || null)}>
          <option value="">Choose a user…</option>
          {users.data?.items.filter((u) => u.role !== "platform_admin").map((u) => (
            <option key={u.id} value={u.id}>{u.full_name} · {ROLE_LABEL[u.role]}</option>
          ))}
        </select>
      </Field>

      {!userId && <Note>Choose a user to see and change what they can do.</Note>}
      {userId && one.isLoading && <Note>Loading…</Note>}
      {userId && one.error && <p role="alert" className="text-sm text-red-700">{one.error.message}</p>}
      {fixed && <Note>Platform admin permissions are fixed.</Note>}

      {target && catalog.data && !fixed && (
        <>
          <PermissionMatrix
            catalog={catalog.data} value={draft} onChange={setDraft}
            grantable={me?.permissions} isPlatform={isPlatform}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!dirty || save.isPending} onClick={() => save.mutate({ id: target.id, permissions: draft })}>
              {save.isPending ? "Saving…" : "Save permissions"}
            </Button>
            <Button variant="outline" disabled={resetDefaults.isPending} onClick={() => resetDefaults.mutate(target.id)}>
              Reset to {ROLE_LABEL[target.role]} defaults
            </Button>
            {(save.error || resetDefaults.error) && <p role="alert" className="text-sm text-red-700">{(save.error ?? resetDefaults.error)?.message}</p>}
            {save.isSuccess && !dirty && <p role="status" className="text-sm text-green-700">Saved.</p>}
          </div>
          <p className="text-xs text-black/50">You can only grant rights you hold yourself. Regions and organizations are view-only for organization admins.</p>
        </>
      )}
    </div>
  );
}