"use client";
import { programsApi, regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { programCreateSchema, type Program } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);

/** Create (no `program`) or edit (`program`) in a modal. Mount it only while open: {open && <ProgramForm .../>} */
export default function ProgramForm({ program, onClose }: { program?: Program; onClose: () => void }) {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const lockedRegionId = me?.region_id ?? null;

  const regions = regionsApi.useAll();
  const tenants = tenantsApi.useAll(isPlatform && !program); // organisation is only chosen on create
  const create = programsApi.useCreate();
  const update = programsApi.useUpdate();
  const mutation = program ? update : create;

  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(programCreateSchema, {
    tenant_id: program?.tenant_id ?? null,
    name: program?.name ?? "",
    code: program?.code ?? "",
    region_id: program?.region_id ?? lockedRegionId,
    start_date: program?.start_date ?? null,
    end_date: program?.end_date ?? null,
    description: program?.description ?? "",
  });

  const submit = handleSubmit((v) => {
    const region_id = lockedRegionId ?? v.region_id; // a disabled select is not submitted, so enforce it here
    if (program) {
      const { tenant_id: _ignored, ...body } = v; // ProgramUpdate has no tenant_id
      update.mutate({ id: program.id, body: { ...body, region_id } }, { onSuccess: onClose });
    } else {
      if (isPlatform && !v.tenant_id) return setError("tenant_id", { message: "Choose an organization" });
      create.mutate({ ...v, region_id, tenant_id: isPlatform ? v.tenant_id : null }, { onSuccess: onClose });
    }
  });

  return (
    <FormModal
      onClose={onClose}
      title={program ? "Edit program" : "Add program"}
      description={program ? `Update the details of ${program.name}.` : "Fill in the details to create a new program."}
      submitLabel={program ? "Save changes" : "Create program"}
      onSubmit={submit}
      loading={mutation.isPending}
      error={mutation.error?.message}
    >
      {isPlatform && !program && (
        <div className="md:col-span-2">
          <Field label="Organization" error={errors.tenant_id?.message}>
            <select className={inputCls} {...register("tenant_id", { setValueAs: empty })}>
              <option value="">Choose an organization…</option>
              {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Name" error={errors.name?.message}><input className={inputCls} placeholder="e.g. Food Aid Oromia" {...register("name")} /></Field>
      <Field label="Code" error={errors.code?.message} hint="Short and unique within your organization."><input className={inputCls} placeholder="e.g. FAO-01" {...register("code")} /></Field>
      <div className="md:col-span-2">
        <Field label="Region" error={errors.region_id?.message} hint={lockedRegionId ? "Your account is limited to this region." : undefined}>
          <select className={inputCls} disabled={!!lockedRegionId} {...register("region_id", { setValueAs: empty })}>
            <option value="">No region</option>
            {regions.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Start date"><input type="date" className={inputCls} {...register("start_date", { setValueAs: empty })} /></Field>
      <Field label="End date" error={errors.end_date?.message}><input type="date" className={inputCls} {...register("end_date", { setValueAs: empty })} /></Field>
      <div className="md:col-span-2">
        <Field label="Description"><textarea rows={3} className={inputCls} placeholder="Optional notes" {...register("description", { setValueAs: empty })} /></Field>
      </div>
    </FormModal>
  );
}