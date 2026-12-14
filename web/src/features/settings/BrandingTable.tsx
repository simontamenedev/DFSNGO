"use client";
import { useRef, useState } from "react";
import { z } from "zod";
import { useMe } from "@/hooks/useAuth";
import { useUpdateBranding, useUploadLogo } from "@/hooks/useTenantBranding";
import { useZodForm } from "@/hooks/useZodForm";
import { Button } from "@/components/ui/Button";
import { Field, inputCls } from "@/components/ui/Field";

const card = "rounded-2xl border border-black/10 bg-white p-6";
const empty = (v: unknown) => (v === "" ? null : v);

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a color like #1b4d3e");

/** Mirrors the API's BrandingUpdate. (Move to lib/schemas.ts if you want it shared.) */
export const brandingFormSchema = z.object({
  name: z.string().trim().min(1, "Required").max(200),
  welcome_message: z.string().max(280, "Up to 280 characters").nullable().optional(),
  primary_color: hex,
  secondary_color: hex,
});

const validHex = (v: string, fallback: string) => (/^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback);

export default function BrandingTab() {
  const { data: me } = useMe();
  const t = me?.tenant;
  const update = useUpdateBranding();
  const upload = useUploadLogo();
  const fileRef = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useZodForm(brandingFormSchema, {
    name: t?.name ?? "",
    welcome_message: t?.welcome_message ?? null,
    primary_color: t?.primary_color ?? "#1b4d3e",
    secondary_color: t?.secondary_color ?? "#f2c14e",
  });
  const primary = watch("primary_color");
  const secondary = watch("secondary_color");
  if (!t) return null;

  const submit = handleSubmit((v) => {
    setSaved(false);
    update.mutate({ ...v }, { onSuccess: () => setSaved(true) });
  });

  // The colour picker and the hex text box edit the same field. Only the text box is registered;
  // the picker writes through setValue, so both stay in sync (registering one name twice does not).
  const pick = (name: "primary_color" | "secondary_color") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValue(name, e.target.value, { shouldDirty: true, shouldValidate: true });

  return (
    <div className="grid max-w-3xl gap-6">
      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold">Logo</h2>
        <div className="flex flex-wrap items-center gap-4">
          {t.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.logo_url} alt="" className="h-16 w-16 rounded-xl border border-black/10 bg-white object-contain" />
          ) : (
            <span className="grid h-16 w-16 place-items-center rounded-xl bg-black/[0.06] text-xs text-black/40">No logo</span>
          )}
          <input
            ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }}
          />
          <Button variant="outline" disabled={upload.isPending} onClick={() => fileRef.current?.click()}>
            {upload.isPending ? "Uploading…" : "Upload logo"}
          </Button>
          {t.logo_url && (
            <Button variant="outline" disabled={update.isPending}
              onClick={() => update.mutate({ name: t.name, primary_color: t.primary_color, secondary_color: t.secondary_color, remove_logo: true })}>
              Remove
            </Button>
          )}
        </div>
        <p className="mt-2 text-xs text-black/50">PNG, JPG or WebP, up to 2 MB.</p>
        {upload.error && <p role="alert" className="mt-2 text-sm text-red-700">{upload.error.message}</p>}
      </section>

      <section className={card}>
        <h2 className="mb-4 text-lg font-semibold">Name and colors</h2>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Field label="Organization name" error={errors.name?.message}><input className={inputCls} {...register("name")} /></Field>
          </div>
          <div className="md:col-span-2">
            <Field label="Welcome message" error={errors.welcome_message?.message} hint="Up to 280 characters.">
              <textarea rows={2} className={inputCls} {...register("welcome_message", { setValueAs: empty })} />
            </Field>
          </div>
          <Field label="Primary color" error={errors.primary_color?.message}>
            <div className="flex items-center gap-3">
              <input type="color" aria-label="Primary color picker" value={validHex(primary, "#000000")} onChange={pick("primary_color")} className="h-10 w-12 cursor-pointer rounded-lg border border-black/10" />
              <input className={inputCls} {...register("primary_color")} />
            </div>
          </Field>
          <Field label="Secondary color" error={errors.secondary_color?.message}>
            <div className="flex items-center gap-3">
              <input type="color" aria-label="Secondary color picker" value={validHex(secondary, "#000000")} onChange={pick("secondary_color")} className="h-10 w-12 cursor-pointer rounded-lg border border-black/10" />
              <input className={inputCls} {...register("secondary_color")} />
            </div>
          </Field>
          <div className="flex items-center gap-4 md:col-span-2">
            <Button type="submit" disabled={update.isPending}>{update.isPending ? "Saving…" : "Save branding"}</Button>
            {update.error && <p role="alert" className="text-sm text-red-700">{update.error.message}</p>}
            {saved && !update.isPending && <p role="status" className="text-sm text-green-700">Saved.</p>}
          </div>
        </form>
      </section>
    </div>
  );
}