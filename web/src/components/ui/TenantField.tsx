"use client";
import { lookupLabel, useLookup } from "@/features/regions/hooks/useLookup";
import { Field, inputCls } from "./Field";

/** Organization picker; mount it only for platform staff (tenant users always use their own). */
export default function TenantField({ error, ...props }: { error?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const tenants = useLookup("/tenants", { paged: false });
  return (
    <Field label="Organization" error={error}>
      <select className={inputCls} {...props}>
        <option value="">Choose an organization…</option>
        {tenants.data?.map((t) => <option key={t.id} value={t.id}>{lookupLabel(t)}</option>)}
      </select>
    </Field>
  );
}
