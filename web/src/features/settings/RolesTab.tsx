"use client";
import { useRoles } from "@/hooks/account";
import { Note } from "@/components/ui/Detail";
import { usePermissionCatalog } from "@/hooks/account";
import PermissionMatrix from "./PermissionMatrix";

export default function RolesTab() {
  const roles = useRoles();
  const catalog = usePermissionCatalog();

  if (roles.isLoading || catalog.isLoading) return <Note>Loading roles…</Note>;
  if (roles.error) return <p role="alert" className="text-sm text-red-700">{roles.error.message}</p>;

  return (
    <div className="max-w-4xl space-y-4">
      <p className="text-sm text-black/60">
        Each role starts with these permissions. Change an individual user from the Permissions tab, or reset them back to these defaults.
      </p>
      {roles.data?.map((r) => (
        <details key={r.role} className="rounded-2xl border border-black/10 bg-white p-5">
          <summary className="cursor-pointer list-none">
            <p className="font-semibold">{r.label}</p>
            <p className="text-sm text-black/60">{r.description}</p>
          </summary>
          <div className="mt-4">
            {catalog.data && <PermissionMatrix catalog={catalog.data} value={r.permissions} isPlatform readOnly />}
          </div>
        </details>
      ))}
    </div>
  );
}