"use client";
// features/branches/BranchForm.tsx
import { branchesApi, regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { branchCreateSchema, type Branch } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);
const optNumber = (v: unknown) => {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
};

export default function BranchForm({ branch, onClose }: { branch?: Branch; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const tenants = tenantsApi.useAll(isPlatform && !branch);
  const regions = regionsApi.useAll(true);
  const create = branchesApi.useCreate();
  const update = branchesApi.useUpdate();
  const mutation = branch ? update : create;

  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(branchCreateSchema, {
    tenant_id: branch?.tenant_id ?? null,
    name: branch?.name ?? "",
    name_am: branch?.name_am ?? null,
    code: branch?.code ?? "",
    region_id: branch?.region_id ?? me?.region_id ?? "",
    address: branch?.address ?? null,
    phone: branch?.phone ?? null,
    latitude: optNumber(branch?.latitude),
    longitude: optNumber(branch?.longitude),
    area_km2: optNumber(branch?.area_km2),
    is_active: branch?.is_active ?? true,
  });

  // Region-limited users can only use their own region (the API enforces this too).
  const regionOptions = (regions.data ?? []).filter((r) => me?.region_id == null || r.id === me.region_id);
  if (branch && !regionOptions.some((r) => r.id === branch.region_id)) {
    regionOptions.unshift({ id: branch.region_id, name: branch.region_name } as (typeof regionOptions)[number]);
  }

  const submit = handleSubmit((v) => {
    if (branch) {
      const { tenant_id: _ignored, ...body } = v; // BranchUpdate has no tenant_id
      update.mutate({ id: branch.id, body }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...v, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} title={branch ? "Edit branch" : "Add branch"}
      description={branch ? `Update ${branch.name}.` : "Add a branch. Coordinates place it on the map."}
      submitLabel={branch ? "Save changes" : "Create branch"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      {isPlatform && !branch && (
        <div className="md:col-span-2">
          <Field label="Organization" error={errors.tenant_id?.message}>
            <select className={inputCls} {...register("tenant_id", { setValueAs: empty })}>
              <option value="">Choose an organization…</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Name" error={errors.name?.message}>
        <input className={inputCls} {...register("name")} />
      </Field>
      <Field label="Name (Amharic)" error={errors.name_am?.message}>
        <input className={inputCls} {...register("name_am", { setValueAs: empty })} />
      </Field>
      <Field label="Code" error={errors.code?.message}>
        <input className={`${inputCls} uppercase`} {...register("code")} />
      </Field>
      <Field label="Region" error={errors.region_id?.message}>
        <select className={inputCls} {...register("region_id")}>
          <option value="">Choose…</option>
          {regionOptions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </Field>
      <div className="md:col-span-2">
        <Field label="Address" error={errors.address?.message}>
          <input className={inputCls} {...register("address", { setValueAs: empty })} />
        </Field>
      </div>
      <Field label="Phone" error={errors.phone?.message}>
        <input type="tel" className={inputCls} {...register("phone", { setValueAs: empty })} />
      </Field>
      <Field label="Area (km²)" error={errors.area_km2?.message}>
        <input type="number" step="any" min="0" inputMode="decimal" className={inputCls} {...register("area_km2", { setValueAs: optNumber })} />
      </Field>
      <Field label="Latitude" error={errors.latitude?.message}>
        <input type="number" step="any" min="-90" max="90" inputMode="decimal" placeholder="e.g. 9.0300" className={inputCls} {...register("latitude", { setValueAs: optNumber })} />
      </Field>
      <Field label="Longitude" error={errors.longitude?.message}>
        <input type="number" step="any" min="-180" max="180" inputMode="decimal" placeholder="e.g. 38.7400" className={inputCls} {...register("longitude", { setValueAs: optNumber })} />
      </Field>
      <label className="flex items-center gap-2 text-sm md:col-span-2">
        <input type="checkbox" className="h-4 w-4" {...register("is_active")} />
        Active (inactive branches can’t be chosen on new disbursements)
      </label>
    </FormModal>
  );
}