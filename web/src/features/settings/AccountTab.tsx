"use client";
import { useState } from "react";
import { useChangePassword } from "@/hooks/account";
import { useZodForm } from "@/hooks/useZodForm";
import { ROLE_LABEL } from "@/lib/permissions";
import { passwordChangeSchema, type User } from "@/lib/schemas";
import { Button } from "@/components/ui/Button";
import { DetailGrid } from "@/components/ui/Detail";
import { Field, inputCls } from "@/components/ui/Field";

const card = "rounded-2xl border border-black/10 bg-white p-6";

export default function AccountTab({ me }: { me: User }) {
  const change = useChangePassword();
  const [done, setDone] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useZodForm(passwordChangeSchema, {
    current_password: "", new_password: "", confirm: "",
  });

  const submit = handleSubmit((v) => {
    setDone(false);
    change.mutate(
      { current_password: v.current_password, new_password: v.new_password },
      { onSuccess: () => { reset(); setDone(true); } },
    );
  });

  return (
    <div className="grid max-w-3xl gap-6">
      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold">Profile</h2>
        <DetailGrid items={[
          { label: "Name", value: me.full_name },
          { label: "Email", value: me.email },
          { label: "Role", value: ROLE_LABEL[me.role] },
          { label: "Organization", value: me.tenant?.name ?? "Platform" },
          { label: "Region", value: me.region_name },
        ]} />
      </section>

      <section className={card}>
        <h2 className="mb-1 text-lg font-semibold">Change password</h2>
        <p className="mb-4 text-sm text-black/60">Use at least 8 characters.</p>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Field label="Current password" error={errors.current_password?.message}>
              <input type="password" autoComplete="current-password" className={inputCls} {...register("current_password")} />
            </Field>
          </div>
          <Field label="New password" error={errors.new_password?.message}>
            <input type="password" autoComplete="new-password" className={inputCls} {...register("new_password")} />
          </Field>
          <Field label="Confirm new password" error={errors.confirm?.message}>
            <input type="password" autoComplete="new-password" className={inputCls} {...register("confirm")} />
          </Field>
          <div className="flex items-center gap-4 md:col-span-2">
            <Button type="submit" disabled={change.isPending}>{change.isPending ? "Saving…" : "Update password"}</Button>
            {change.error && <p role="alert" className="text-sm text-red-700">{change.error.message}</p>}
            {done && <p role="status" className="text-sm text-green-700">Password updated.</p>}
          </div>
        </form>
      </section>
    </div>
  );
}