"use client";
import { regionsApi } from "@/hooks/resources";
import { useZodForm } from "@/hooks/useZodForm";
import { regionCreateSchema, type Region } from "@/lib/schemas";
import { FormDialog } from "@/components/ui/Dialog";
import { Field, inputCls } from "@/components/ui/Field";
import { emptyToNull, numOrNull } from "@/app/lib/formHelpers";

const num = (name: string, label: string, step = "0.01") => ({ name, label, step });
const COORDS = [
  num("latitude", "Centre latitude"), num("longitude", "Centre longitude"),
  num("south_lat", "South"), num("north_lat", "North"), num("west_lon", "West"), num("east_lon", "East"),
] as const;

/** Create or edit a region (platform staff; tenant admins only get read access). */
export default function RegionForm({ region, onClose }: { region?: Region; onClose: () => void }) {
  const create = regionsApi.useCreate();
  const update = regionsApi.useUpdate();
  const mutation = region ? update : create;
  const r = region as Record<string, unknown> | undefined;

  const { register, handleSubmit, formState: { errors } } = useZodForm(regionCreateSchema, {
    code: region?.code ?? "", name: region?.name ?? "",
    name_am: (r?.name_am as string | null) ?? "", capital: (r?.capital as string | null) ?? "",
    latitude: (r?.latitude as number | null) ?? null, longitude: (r?.longitude as number | null) ?? null,
    south_lat: (r?.south_lat as number | null) ?? null, north_lat: (r?.north_lat as number | null) ?? null,
    west_lon: (r?.west_lon as number | null) ?? null, east_lon: (r?.east_lon as number | null) ?? null,
    default_zoom: (r?.default_zoom as number | null) ?? null,
  });

  const submit = handleSubmit((v) => {
    if (region) update.mutate({ id: region.id, body: v }, { onSuccess: onClose });
    else create.mutate(v, { onSuccess: onClose });
  });

  return (
    <FormDialog
      onClose={onClose} onSubmit={submit} title={region ? "Edit region" : "Add region"}
      description="Coordinates are used to frame the map; approximate is fine"
      submitLabel={region ? "Save changes" : "Create region"} submitting={mutation.isPending} error={mutation.error?.message}
    >
      <Field label="Code" error={errors.code?.message as string | undefined}><input className={`${inputCls} uppercase`} maxLength={10} {...register("code")} /></Field>
      <Field label="Name" error={errors.name?.message as string | undefined}><input className={inputCls} {...register("name")} /></Field>
      <Field label="Name (Amharic)"><input className={inputCls} lang="am" {...register("name_am", { setValueAs: emptyToNull })} /></Field>
      <Field label="Capital"><input className={inputCls} {...register("capital", { setValueAs: emptyToNull })} /></Field>
      {COORDS.map((c) => (
        <Field key={c.name} label={c.label} error={(errors as Record<string, { message?: string }>)[c.name]?.message}>
          <input type="number" step={c.step} className={inputCls} {...register(c.name as "latitude", { setValueAs: numOrNull })} />
        </Field>
      ))}
      <Field label="Default map zoom"><input type="number" min={1} max={20} className={inputCls} {...register("default_zoom", { setValueAs: numOrNull })} /></Field>
    </FormDialog>
  );
}
