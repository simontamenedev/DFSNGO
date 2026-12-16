"use client";
import { donorsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { donorCreateSchema, type Donor } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);

export default function DonorForm({ donor, onClose }: { donor?: Donor; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const tenants = tenantsApi.useAll(isPlatform && !donor);
  const create = donorsApi.useCreate();
  const update = donorsApi.useUpdate();
  const mutation = donor ? update : create;

  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(donorCreateSchema, {
    tenant_id: donor?.tenant_id ?? null,
    name: donor?.name ?? "",
    donor_type: donor?.donor_type ?? null,
    email: donor?.email ?? null,
    phone: donor?.phone ?? null,
    notes: donor?.notes ?? null,
  });

  const submit = handleSubmit((v) => {
    if (donor) {
      const { tenant_id: _ignored, ...body } = v; // DonorUpdate has no tenant_id
      update.mutate({ id: donor.id, body }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...v, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} title={donor ? "Edit donor" : "Add donor"}
      description={donor ? `Update the details of ${donor.name}.` : "Fill in the details to add a donor."}
      submitLabel={donor ? "Save changes" : "Create donor"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      {isPlatform && !donor && (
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
      <Field label="Type" error={errors.donor_type?.message}>
        <select className={inputCls} {...register("donor_type", { setValueAs: empty })}>
          <option value="">Unspecified</option>
          <option value="individual">Individual</option>
          <option value="organization">Organization</option>
          <option value="government">Government</option>
        </select>
      </Field>
      <Field label="Email" error={errors.email?.message}><input type="email" className={inputCls} {...register("email", { setValueAs: empty })} /></Field>
      <Field label="Phone"><input className={inputCls} {...register("phone", { setValueAs: empty })} /></Field>
      <div className="md:col-span-2">
        <Field label="Notes"><textarea rows={3} className={inputCls} {...register("notes", { setValueAs: empty })} /></Field>
      </div>
    </FormModal>
  );
}