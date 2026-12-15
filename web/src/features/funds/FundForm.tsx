"use client";
import { fundsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { FUND_TYPES, fundCreateSchema, type Fund } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);
const label = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export default function FundForm({ fund, onClose }: { fund?: Fund; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const tenants = tenantsApi.useAll(isPlatform && !fund);
  const create = fundsApi.useCreate();
  const update = fundsApi.useUpdate();
  const mutation = fund ? update : create;

  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(fundCreateSchema, {
    tenant_id: fund?.tenant_id ?? null,
    name: fund?.name ?? "",
    code: fund?.code ?? "",
    fund_type: fund?.fund_type ?? FUND_TYPES[0],
    currency: fund?.currency ?? me?.tenant?.default_currency ?? "ETB",
    description: fund?.description ?? null,
  });

  const submit = handleSubmit((v) => {
    const body = { ...v, currency: v.currency.toUpperCase() };
    if (fund) {
      const { tenant_id: _ignored, ...rest } = body; // FundUpdate has no tenant_id
      update.mutate({ id: fund.id, body: rest }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...body, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} title={fund ? "Edit fund" : "Add fund"}
      description={fund ? `Update the details of ${fund.name}.` : "Fill in the details to add a fund."}
      submitLabel={fund ? "Save changes" : "Create fund"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      {isPlatform && !fund && (
        <div className="md:col-span-2">
          <Field label="Organization" error={errors.tenant_id?.message}>
            <select className={inputCls} {...register("tenant_id", { setValueAs: empty })}>
              <option value="">Choose an organization…</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
      <Field label="Code" error={errors.code?.message}><input className={inputCls} {...register("code")} /></Field>
      <Field label="Type" error={errors.fund_type?.message}>
        <select className={inputCls} {...register("fund_type", { setValueAs: empty })}>
          {FUND_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}
        </select>
      </Field>
      <Field label="Currency" error={errors.currency?.message}>
        <input maxLength={3} className={`${inputCls} uppercase`} {...register("currency")} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Description"><textarea rows={3} className={inputCls} {...register("description", { setValueAs: empty })} /></Field>
      </div>
    </FormModal>
  );
}
