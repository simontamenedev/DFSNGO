"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldPath } from "react-hook-form";
import { regionFormSchema, type Region, type RegionFormValues } from "../regionSchemas";
import { Button } from "@/components/ui/Button";

// Empty input -> null, so optional fields round-trip cleanly to the API.
const optText = { setValueAs: (v: string) => (typeof v === "string" && v.trim() ? v.trim() : null) };
const optNum = { setValueAs: (v: string | number | null) => (v === "" || v === null || v === undefined ? null : Number(v)) };
const reqNum = { setValueAs: (v: string | number) => (v === "" ? NaN : Number(v)) };

const input = "w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--brand)] read-only:bg-black/[0.04]";

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-black/55">{label}</span>
      {children}
      {error ? <span role="alert" className="mt-1 block text-xs text-red-600">{error}</span>
        : hint ? <span className="mt-1 block text-xs text-black/40">{hint}</span> : null}
    </label>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-2xl border border-black/10 bg-white p-6">
      <legend className="px-2 text-sm font-semibold">{title}</legend>
      {hint && <p className="-mt-1 mb-4 text-xs text-black/45">{hint}</p>}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function toFormValues(r?: Region): RegionFormValues {
  return {
    code: r?.code ?? "", name: r?.name ?? "", name_am: r?.name_am ?? null, capital: r?.capital ?? null,
    latitude: r?.latitude ?? null, longitude: r?.longitude ?? null,
    south_lat: r?.south_lat ?? null, north_lat: r?.north_lat ?? null, west_lon: r?.west_lon ?? null, east_lon: r?.east_lon ?? null,
    default_zoom: r?.default_zoom ?? 7, area_km2: r?.area_km2 ?? null, population: r?.population ?? null,
    description: r?.description ?? null,
  };
}

export default function RegionForm({
  region, submitting, serverError, onSubmit, onCancel,
}: {
  region?: Region; // omit for "create"
  submitting?: boolean;
  serverError?: string;
  onSubmit: (values: RegionFormValues) => void | Promise<void>;
  onCancel?: () => void;
}) {
  const editing = !!region;
  const { register, handleSubmit, formState: { errors } } = useForm<RegionFormValues>({
    resolver: zodResolver(regionFormSchema),
    defaultValues: toFormValues(region),
  });
  const err = (k: FieldPath<RegionFormValues>) => errors[k]?.message as string | undefined;
  const num = { type: "number" as const, step: "any" as const, inputMode: "decimal" as const };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <Section title="Identity">
        <Field label="Code" error={err("code")} hint={editing ? "Code cannot be changed" : "e.g. OR"}>
          <input className={input} readOnly={editing} maxLength={10} {...register("code")} />
        </Field>
        <Field label="Name (English)" error={err("name")}><input className={input} {...register("name")} /></Field>
        <Field label="Name (አማርኛ)" error={err("name_am")}><input className={input} lang="am" {...register("name_am", optText)} /></Field>
        <Field label="Capital / administrative centre" error={err("capital")}><input className={input} {...register("capital", optText)} /></Field>
      </Section>

      <Section title="Map location" hint="Centre point places the pin; the bounding box frames the region and is drawn on the map.">
        <Field label="Latitude" error={err("latitude")} hint="3.2 – 15.2"><input className={input} {...num} {...register("latitude", optNum)} /></Field>
        <Field label="Longitude" error={err("longitude")} hint="32.5 – 48.2"><input className={input} {...num} {...register("longitude", optNum)} /></Field>
        <Field label="South edge (lat)" error={err("south_lat")}><input className={input} {...num} {...register("south_lat", optNum)} /></Field>
        <Field label="North edge (lat)" error={err("north_lat")}><input className={input} {...num} {...register("north_lat", optNum)} /></Field>
        <Field label="West edge (lon)" error={err("west_lon")}><input className={input} {...num} {...register("west_lon", optNum)} /></Field>
        <Field label="East edge (lon)" error={err("east_lon")}><input className={input} {...num} {...register("east_lon", optNum)} /></Field>
        <Field label="Default zoom" error={err("default_zoom")} hint="1 (world) – 20 (street)">
          <input className={input} type="number" min={1} max={20} {...register("default_zoom", reqNum)} />
        </Field>
      </Section>

      <Section title="Profile">
        <Field label="Area (km²)" error={err("area_km2")}><input className={input} {...num} {...register("area_km2", optNum)} /></Field>
        <Field label="Population" error={err("population")}><input className={input} type="number" min={0} step={1} {...register("population", optNum)} /></Field>
        <div className="sm:col-span-2">
          <Field label="Description" error={err("description")}>
            <textarea rows={4} className={input} {...register("description", optText)} />
          </Field>
        </div>
      </Section>

      {serverError && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{serverError}</p>}

      <div className="flex justify-end gap-3">
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={submitting}>{submitting ? "Saving…" : editing ? "Save changes" : "Create region"}</Button>
      </div>
    </form>
  );
}