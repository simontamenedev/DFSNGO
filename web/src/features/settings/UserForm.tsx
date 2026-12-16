"use client";
import { regionsApi, tenantsApi, usersApi } from "@/hooks/resources";
import { useRoles } from "@/hooks/account";
import { useMe } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { ROLE_LABEL } from "@/lib/permissions";
import { userCreateSchema, type ManagedUser, type Role } from "@/lib/schemas";
import { Field, inputCls } from "@/components/ui/Field";
import { FormModal } from "@/components/ui/Modal";

const empty = (v: unknown) => (v === "" ? null : v);

export default function UserForm({ user, onClose }: { user?: ManagedUser; onClose: () => void }) {
  const { data: me } = useMe();
  // The current user is not under a tenant: they may pick an organization for the new user, but it is optional.
  const noTenant = !!me && me.tenant_id == null;
  const roles = useRoles();
  const regions = regionsApi.useAll();
  const tenants = tenantsApi.useAll(noTenant && !user);
  const create = usersApi.useCreate();
  const update = usersApi.useUpdate();
  const mutation = user ? update : create;

  const { register, handleSubmit, setError, formState: { errors } } = useZodForm(userCreateSchema, {
    tenant_id: user?.tenant_id ?? null,
    email: user?.email ?? "",
    full_name: user?.full_name ?? "",
    role: (user?.role ?? "fund_manager") as Role,
    region_id: user?.region_id ?? null,
    password: null,
    status: user?.status ?? "active",
  });
  const roleOptions = (roles.data ?? []).filter((r) => r.assignable || r.role === user?.role);
  const locked = user?.role === "platform_admin"; // role of a platform admin cannot change

  const submit = handleSubmit((v) => {
    if (user) {
      update.mutate(
        { id: user.id, body: { full_name: v.full_name, role: v.role, region_id: v.region_id, status: v.status ?? "active" } },
        { onSuccess: onClose },
      );
      return;
    }
    if (!v.password) return setError("password", { message: "Set an initial password (8+ characters)" });
    const { status: _s, ...body } = v;
    // Optional organization. Users under a tenant send none: the API uses their own tenant.
    create.mutate({ ...body, tenant_id: noTenant ? v.tenant_id ?? null : null }, { onSuccess: onClose });
  });

  return (
    <FormModal
      onClose={onClose}
      title={user ? "Edit user" : "Add user"}
      description={user ? `Update ${user.full_name}. Changing the role resets their permissions to that role's defaults.` : "They get the default permissions for the role you choose."}
      submitLabel={user ? "Save changes" : "Create user"}
      onSubmit={submit} loading={mutation.isPending} error={mutation.error?.message}
    >
      <Field label="Full name" error={errors.full_name?.message}><input className={inputCls} {...register("full_name")} /></Field>
      <Field label="Email" error={errors.email?.message}><input type="email" readOnly={!!user} className={inputCls} {...register("email")} /></Field>

      <Field label="Role" error={errors.role?.message}>
        <select className={inputCls} disabled={locked} {...register("role")}>
          {roleOptions.map((r) => <option key={r.role} value={r.role}>{ROLE_LABEL[r.role as Role] ?? r.label}</option>)}
        </select>
      </Field>

      {noTenant && !user && (
        <Field label="Organization (optional)" error={errors.tenant_id?.message}>
          <select className={inputCls} {...register("tenant_id", { setValueAs: empty })}>
            <option value="">No organization</option>
            {tenants.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
      )}

      <Field label="Region" error={errors.region_id?.message} hint="Limits this user to one region (typical for field officers).">
        <select className={inputCls} {...register("region_id", { setValueAs: empty })}>
          <option value="">All regions</option>
          {regions.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </Field>

      {user ? (
        <Field label="Status" error={errors.status?.message}>
          <select className={inputCls} {...register("status")}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </Field>
      ) : (
        <Field label="Initial password" error={errors.password?.message}>
          <input type="password" autoComplete="new-password" className={inputCls} {...register("password", { setValueAs: empty })} />
        </Field>
      )}
    </FormModal>
  );
}