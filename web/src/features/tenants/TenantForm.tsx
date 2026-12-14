"use client";
import { tenantsApi } from "@/hooks/resources";
import { useZodForm } from "@/hooks/useZodForm";
import { tenantCreateSchema, type Tenant } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);

export default function TenantForm({ tenant, onClose }: { tenant?: Tenant; onClose: () => void }) {
  const create = tenantsApi.useCreate();
  const update = tenantsApi.useUpdate();
  const mutation = tenant ? update : create;

  const { register, handleSubmit, formState: { errors } } = useZodForm(tenantCreateSchema, {
    name: tenant?.name ?? "",
    slug: tenant?.slug ?? "",
    default_currency: tenant?.default_currency ?? "ETB",
    country: tenant?.country ?? null,
    contact_email: tenant?.contact_email ?? null,
  });

  const submit = handleSubmit((v) => {
    if (tenant) {
      const { slug: _ignored, ...body } = v; // slug is immutable
      update.mutate({ id: tenant.id, body }, { onSuccess: onClose });
    } else {
      create.mutate(v, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose} title={tenant ? "Edit organization" : "Add organization"}
      description={tenant ? `Update ${tenant.name}.` : "Create a new NGO workspace."}
      submitLabel={tenant ? "Save changes" : "Create organization"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
      <Field label="Slug" error={errors.slug?.message} hint={tenant ? "Cannot be changed." : "Lowercase, numbers and dashes."}>
        <input className={inputCls} readOnly={!!tenant} {...register("slug")} />
      </Field>
      <Field label="Default currency" error={errors.default_currency?.message}><input className={inputCls} maxLength={3} {...register("default_currency")} /></Field>
      <Field label="Country" error={errors.country?.message} hint="2-letter code, e.g. ET.">
        <input className={inputCls} maxLength={2} {...register("country", { setValueAs: empty })} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Contact email" error={errors.contact_email?.message}>
          <input type="email" className={inputCls} {...register("contact_email", { setValueAs: empty })} />
        </Field>
      </div>
    </FormModal>
  );
}
