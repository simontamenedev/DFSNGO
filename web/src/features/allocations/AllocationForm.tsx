"use client";
// features/allocations/AllocationForm.tsx
import { allocationsApi, fundsApi, programsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { allocationCreateSchema, type Allocation } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);
const toNumber = (v: unknown) => {
  if (v === "" || v == null) return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
};

export default function AllocationForm({ allocation, onClose }: { allocation?: Allocation; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const tenants = tenantsApi.useAll(isPlatform && !allocation);
  const create = allocationsApi.useCreate();
  const update = allocationsApi.useUpdate();
  const mutation = allocation ? update : create;

  const { register, handleSubmit, setError, setValue, watch, formState: { errors } } = useZodForm(allocationCreateSchema, {
    tenant_id: allocation?.tenant_id ?? null,
    fund_id: allocation?.fund_id ?? "",
    program_id: allocation?.program_id ?? "",
    amount: toNumber(allocation?.amount) as number,
  });

  // Edit: the record's own tenant. Create: the chosen tenant (platform admin) or the user's own tenant.
  const chosenTenant = watch("tenant_id");
  const tenantId = allocation?.tenant_id ?? (isPlatform ? chosenTenant : me?.tenant_id) ?? null;
  const ready = !!tenantId;

  const funds = fundsApi.useAll(ready, { tenant_id: tenantId ?? undefined });
  const programs = programsApi.useAll(ready, { tenant_id: tenantId ?? undefined });

  // In edit mode the current fund/program must exist as an option when the form mounts.
  const fundOptions = (funds.data ?? []).map((f) => ({ id: f.id, label: `${f.name} (${f.code})` }));
  if (allocation && !fundOptions.some((f) => f.id === allocation.fund_id)) {
    fundOptions.unshift({ id: allocation.fund_id, label: allocation.fund_name });
  }
  const programOptions = (programs.data ?? []).map((p) => ({ id: p.id, label: `${p.name} (${p.code})` }));
  if (allocation && !programOptions.some((p) => p.id === allocation.program_id)) {
    programOptions.unshift({ id: allocation.program_id, label: `${allocation.program_name} (${allocation.program_code})` });
  }
  const placeholder = ready ? "Choose…" : "Choose an organization first…";

  const submit = handleSubmit((v) => {
    if (allocation) {
      const { tenant_id: _ignored, ...body } = v; // AllocationUpdate has no tenant_id
      update.mutate({ id: allocation.id, body }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...v, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} title={allocation ? "Edit allocation" : "Add allocation"}
      description={allocation
        ? `Update the draft allocation to ${allocation.program_name}.`
        : "Move budget from a fund to a program. It starts as a draft."}
      submitLabel={allocation ? "Save changes" : "Create allocation"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      {isPlatform && !allocation && (
        <div className="md:col-span-2">
          <Field label="Organization" error={errors.tenant_id?.message}>
            <select
              className={inputCls}
              {...register("tenant_id", {
                setValueAs: empty,
                // a fund or program from the previous organization must not be submitted
                onChange: () => { setValue("fund_id", ""); setValue("program_id", ""); },
              })}
            >
              <option value="">Choose an organization…</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Fund" error={errors.fund_id?.message}>
        <select className={inputCls} disabled={!ready} {...register("fund_id")}>
          <option value="">{placeholder}</option>
          {fundOptions.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </select>
      </Field>
      <Field label="Program" error={errors.program_id?.message}>
        <select className={inputCls} disabled={!ready} {...register("program_id")}>
          <option value="">{placeholder}</option>
          {programOptions.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </Field>
      <div className="md:col-span-2">
        <Field label="Amount" error={errors.amount?.message}>
          <input type="number" step="0.01" min="0" inputMode="decimal" className={inputCls} {...register("amount", { setValueAs: toNumber })} />
        </Field>
      </div>
    </FormModal>
  );
}
