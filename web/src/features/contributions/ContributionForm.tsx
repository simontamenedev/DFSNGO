"use client";
import { contributionsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { contributionCreateSchema, type Contribution } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";
import TenantField from "@/components/ui/TenantField";
import { lookupLabel, LookupRow, useLookup } from "../regions/hooks/useLookup";
import { emptyToNull } from "@/app/lib/formHelpers";

const CURRENCIES = ["ETB", "USD", "EUR", "GBP"];

// The amount box gives a string. Turn it into a number (undefined when empty, so the
// "Enter an amount" message only shows for a truly empty box).
const toNumber = (v: unknown) => {
  if (v === "" || v == null) return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? undefined : n;
};

/** Create (no `contribution`) or edit. Mount-to-open: {open && <ContributionForm onClose={…} />} */
export default function ContributionForm({ contribution, onClose }: { contribution?: Contribution; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const create = contributionsApi.useCreate();
  const update = contributionsApi.useUpdate();
  const mutation = contribution ? update : create;
  const donors = useLookup("/donors", { sort: "name" });
  const funds = useLookup("/funds", { paged: false });

  const { register, handleSubmit, setError, watch, formState: { errors } } = useZodForm(contributionCreateSchema, {
    tenant_id: contribution?.tenant_id ?? null,
    donor_id: contribution?.donor_id ?? "",
    fund_id: contribution?.fund_id ?? "",
    // The API sends Decimal as a string; the schema expects a number.
    amount: toNumber(contribution?.amount) as number,
    currency: contribution?.currency ?? (me?.tenant as { default_currency?: string } | null | undefined)?.default_currency ?? "ETB",
    received_on: contribution?.received_on ?? new Date().toISOString().slice(0, 10),
    reference: contribution?.reference ?? "",
  });

  // Platform staff see every tenant's donors/funds, so narrow them to the chosen organization.
  const tenantId = watch("tenant_id") as string | null | undefined;
  const forTenant = (rows?: LookupRow[]) => (rows ?? []).filter((r) => !isPlatform || !tenantId || r.tenant_id === tenantId);

  const submit = handleSubmit((v) => {
    if (contribution) {
      const { tenant_id: _ignored, ...body } = v; // eslint-disable-line @typescript-eslint/no-unused-vars
      update.mutate({ id: contribution.id, body }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...v, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} onSubmit={submit} title={contribution ? "Edit contribution" : "Record contribution"}
      description="Money received from a donor into a fund"
      submitLabel={contribution ? "Save changes" : "Record contribution"}
      loading={mutation.isPending} error={mutation.error?.message}
    >
      {isPlatform && !contribution && (
        <div className="md:col-span-2"><TenantField error={errors.tenant_id?.message as string | undefined} {...register("tenant_id", { setValueAs: emptyToNull })} /></div>
      )}
      <Field label="Donor" error={errors.donor_id?.message as string | undefined}>
        <select className={inputCls} {...register("donor_id")}>
          <option value="">Choose a donor…</option>
          {forTenant(donors.data).map((d) => <option key={d.id} value={d.id}>{lookupLabel(d)}</option>)}
        </select>
      </Field>
      <Field label="Fund" error={errors.fund_id?.message as string | undefined}>
        <select className={inputCls} {...register("fund_id")}>
          <option value="">Choose a fund…</option>
          {forTenant(funds.data).map((f) => <option key={f.id} value={f.id}>{lookupLabel(f)}</option>)}
        </select>
      </Field>
      <Field label="Amount" error={errors.amount?.message as string | undefined}>
        <input
          type="number" step="0.01" min="0" inputMode="decimal" className={inputCls}
          {...register("amount", { setValueAs: toNumber })}
        />
      </Field>
      <Field label="Currency" error={errors.currency?.message as string | undefined}>
        <select className={inputCls} {...register("currency")}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </Field>
      <Field label="Received on" error={errors.received_on?.message as string | undefined}>
        <input type="date" className={inputCls} {...register("received_on")} />
      </Field>
      <Field label="Reference"><input className={inputCls} placeholder="Bank slip / transfer no." {...register("reference", { setValueAs: emptyToNull })} /></Field>
    </FormModal>
  );
}