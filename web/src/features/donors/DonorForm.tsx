"use client";
import { beneficiariesApi, disbursementsApi, programsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { disbursementCreateSchema, type Disbursement } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);

// Match these to the backend's payment method values.
const METHODS = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "mobile_money", label: "Mobile money" },
  { value: "cash", label: "Cash" },
];

export default function DisbursementForm({ disbursement, onClose }: { disbursement?: Disbursement; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const tenants = tenantsApi.useAll(isPlatform && !disbursement);
  const create = disbursementsApi.useCreate();
  const update = disbursementsApi.useUpdate();
  const mutation = disbursement ? update : create;

  const { register, handleSubmit, setError, setValue, watch, formState: { errors } } = useZodForm(disbursementCreateSchema, {
    tenant_id: disbursement?.tenant_id ?? null,
    program_id: disbursement?.program_id ?? "",
    beneficiary_id: disbursement?.beneficiary_id ?? "",
    amount: (disbursement ? Number(disbursement.amount) : undefined) as number,
    currency: disbursement?.currency ?? me?.tenant?.default_currency ?? "ETB",
    method: disbursement?.method ?? null,
    scheduled_for: disbursement?.scheduled_for?.slice(0, 10) ?? null,
    payment_reference: disbursement?.payment_reference ?? null,
  });

  // Edit: the record's own tenant. Create: the chosen tenant (platform admin) or the user's own tenant.
  const chosenTenant = watch("tenant_id");
  const tenantId = disbursement?.tenant_id ?? (isPlatform ? chosenTenant : me?.tenant_id) ?? null;
  const ready = !!tenantId;

  // Look programs and beneficiaries up by tenant id. Requires useAll(enabled, params) to forward params
  // as query parameters and to include them in the query key.
  const programs = programsApi.useAll(ready, { tenant_id: tenantId ?? undefined });
  const beneficiaries = beneficiariesApi.useAll(ready, { tenant_id: tenantId ?? undefined });

  // In edit mode the current program/beneficiary must exist as an option when the form mounts,
  // otherwise the uncontrolled <select> cannot show it before the lists finish loading.
  const programOptions = [...(programs.data ?? [])].map((p) => ({ id: p.id, label: `${p.name} (${p.code})` }));
  if (disbursement && !programOptions.some((p) => p.id === disbursement.program_id)) {
    programOptions.unshift({ id: disbursement.program_id, label: `${disbursement.program_name} (${disbursement.program_code})` });
  }
  const beneficiaryOptions = [...(beneficiaries.data ?? [])].map((b) => ({ id: b.id, label: `${b.full_name} (${b.external_ref})` }));
  if (disbursement && !beneficiaryOptions.some((b) => b.id === disbursement.beneficiary_id)) {
    beneficiaryOptions.unshift({
      id: disbursement.beneficiary_id,
      label: `${disbursement.beneficiary_name}${disbursement.beneficiary_ref ? ` (${disbursement.beneficiary_ref})` : ""}`,
    });
  }
  const placeholder = ready ? "Choose…" : "Choose an organization first…";

  const submit = handleSubmit((v) => {
    const body = { ...v, currency: v.currency.toUpperCase() };
    if (disbursement) {
      const { tenant_id: _ignored, ...rest } = body; // DisbursementUpdate has no tenant_id
      update.mutate({ id: disbursement.id, body: rest }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...body, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} title={disbursement ? "Edit disbursement" : "Add disbursement"}
      description={disbursement
        ? `Update the pending disbursement to ${disbursement.beneficiary_name}.`
        : "Fill in the details to schedule a payment. It starts as pending."}
      submitLabel={disbursement ? "Save changes" : "Create disbursement"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      {isPlatform && !disbursement && (
        <div className="md:col-span-2">
          <Field label="Organization" error={errors.tenant_id?.message}>
            <select
              className={inputCls}
              {...register("tenant_id", {
                setValueAs: empty,
                // a program or beneficiary from the previous organization must not be submitted
                onChange: () => { setValue("program_id", ""); setValue("beneficiary_id", ""); },
              })}
            >
              <option value="">Choose an organization…</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Program" error={errors.program_id?.message}>
        <select className={inputCls} disabled={!ready} {...register("program_id")}>
          <option value="">{placeholder}</option>
          {programOptions.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </Field>
      <Field label="Beneficiary" error={errors.beneficiary_id?.message}>
        <select className={inputCls} disabled={!ready} {...register("beneficiary_id")}>
          <option value="">{placeholder}</option>
          {beneficiaryOptions.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
        </select>
      </Field>
      <Field label="Amount" error={errors.amount?.message}>
        <input type="number" step="0.01" min="0" className={inputCls} {...register("amount", { valueAsNumber: true })} />
      </Field>
      <Field label="Currency" error={errors.currency?.message}>
        <input maxLength={3} className={`${inputCls} uppercase`} {...register("currency")} />
      </Field>
      <Field label="Method" error={errors.method?.message}>
        <select className={inputCls} {...register("method", { setValueAs: empty })}>
          <option value="">Unspecified</option>
          {METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
      </Field>
      <Field label="Scheduled for" error={errors.scheduled_for?.message}>
        <input type="date" className={inputCls} {...register("scheduled_for", { setValueAs: empty })} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Payment reference" error={errors.payment_reference?.message}>
          <input className={inputCls} {...register("payment_reference", { setValueAs: empty })} />
        </Field>
      </div>
    </FormModal>
  );
}