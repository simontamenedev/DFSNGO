"use client";
import { beneficiariesApi, regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { beneficiaryCreateSchema, type Beneficiary } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);
const num = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v));

export default function BeneficiaryForm({ beneficiary, onClose }: { beneficiary?: Beneficiary; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const tenants = tenantsApi.useAll(isPlatform && !beneficiary);
  const regions = regionsApi.useAll(true);
  const create = beneficiariesApi.useCreate();
  const update = beneficiariesApi.useUpdate();
  const mutation = beneficiary ? update : create;

  // bank_account / mobile_money_number are not in the list response, so they start empty on edit.
  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(beneficiaryCreateSchema, {
    tenant_id: beneficiary?.tenant_id ?? null,
    external_ref: beneficiary?.external_ref ?? "",
    full_name: beneficiary?.full_name ?? "",
    national_id: beneficiary?.national_id ?? null,
    phone: beneficiary?.phone ?? null,
    region: beneficiary?.region ?? null,
    household_size: beneficiary?.household_size ?? null,
    bank_account: null,
    mobile_money_number: null,
    sex: beneficiary?.sex ?? null,
    date_of_birth: beneficiary?.date_of_birth?.slice(0, 10) ?? null,
  });

  // The beneficiary's region is stored as the region's name. Region-limited users only see their own region.
  // The current value always stays in the list (first, so its <option> is stable) even if it is not a known region.
  const regionNames = (regions.data ?? [])
    .filter((r) => me?.region_id == null || r.id === me.region_id)
    .map((r) => r.name);
  const regionOptions = [...new Set([...(beneficiary?.region ? [beneficiary.region] : []), ...regionNames])];

  const submit = handleSubmit((v) => {
    if (beneficiary) {
      const { tenant_id: _ignored, ...body } = v; // BeneficiaryUpdate has no tenant_id
      update.mutate({ id: beneficiary.id, body }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...v, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose}
      title={beneficiary ? "Edit beneficiary" : "Add beneficiary"}
      description={beneficiary ? `Update the details of ${beneficiary.full_name}.` : "Fill in the details to register a beneficiary."}
      submitLabel={beneficiary ? "Save changes" : "Create beneficiary"}
      onSubmit={submit}
      loading={mutation.isPending}
      error={mutation.error?.message}
    >
      {isPlatform && !beneficiary && (
        <div className="md:col-span-2">
          <Field label="Organization" error={errors.tenant_id?.message}>
            <select className={inputCls} {...register("tenant_id", { setValueAs: empty })}>
              <option value="">Choose an organization…</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Full name" error={errors.full_name?.message}><input className={inputCls} {...register("full_name")} /></Field>
      <Field label="Sex" error={errors.sex?.message}>
        <select className={inputCls} {...register("sex", { setValueAs: empty })}>
          <option value="">Not specified</option>
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
      </Field>
      <Field label="Date of birth" error={errors.date_of_birth?.message}>
        <input type="date" max={new Date().toISOString().slice(0, 10)} className={inputCls} {...register("date_of_birth", { setValueAs: empty })} />
      </Field>
      <Field label="External reference" error={errors.external_ref?.message} hint="Unique within your organization.">
        <input className={inputCls} placeholder="e.g. BEN-0001" {...register("external_ref")} />
      </Field>
      <Field label="National ID" error={errors.national_id?.message}><input className={inputCls} {...register("national_id", { setValueAs: empty })} /></Field>
      <Field label="Phone" error={errors.phone?.message}><input className={inputCls} {...register("phone", { setValueAs: empty })} /></Field>
      <Field label="Region" error={errors.region?.message}>
        <select className={inputCls} {...register("region", { setValueAs: empty })}>
          <option value="">Not specified</option>
          {regionOptions.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </Field>
      <Field label="Household size" error={errors.household_size?.message}>
        <input type="number" min={1} className={inputCls} {...register("household_size", { setValueAs: num })} />
      </Field>
      <Field label="Bank account" error={errors.bank_account?.message} hint={beneficiary ? "Leave empty to keep it unchanged." : undefined}>
        <input className={inputCls} autoComplete="off" {...register("bank_account", { setValueAs: empty })} />
      </Field>
      <Field label="Mobile money number" error={errors.mobile_money_number?.message}>
        <input className={inputCls} autoComplete="off" {...register("mobile_money_number", { setValueAs: empty })} />
      </Field>
    </FormModal>
  );
}