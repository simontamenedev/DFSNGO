"use client";
import { useLogin } from "@/hooks/useAuth";
import { useZodForm } from "@/hooks/useZodForm";
import { Button } from "@/components/ui/Button";
import { Field, FormError, inputCls } from "@/components/ui/Field";
import { loginSchema } from "../lib/schemas";
import { DEFAULT_BRAND } from "../lib/constants";

export default function LoginPage() {
  const login = useLogin();
  const { register, handleSubmit, formState: { errors } } = useZodForm(loginSchema);

  return (
    <main style={{ "--brand": DEFAULT_BRAND.primary } as React.CSSProperties} className="grid min-h-screen place-items-center p-6">
      <form onSubmit={handleSubmit((v) => login.mutate(v))} className="w-full max-w-sm space-y-5 rounded-lg border border-black/10 bg-white p-8">
        <div>
          <h1 className="text-2xl font-semibold">Sign in to DFS NGO</h1>
          <p className="mt-1 text-sm text-black/60">Use the email your organization registered for you.</p>
        </div>
        <Field label="Email" error={errors.email?.message}>
          <input type="email" autoComplete="username" className={inputCls} {...register("email")} />
        </Field>
        <Field label="Password" error={errors.password?.message}>
          <input type="password" autoComplete="current-password" className={inputCls} {...register("password")} />
        </Field>
        <FormError message={login.error?.message} />
        <Button type="submit" loading={login.isPending} className="w-full">Sign in</Button>
      </form>
    </main>
  );
}