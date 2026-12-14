"use client";
import { regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { DateFilter, FilterBar, SelectFilter } from "@/components/ui/FilterBar";
import { DEFAULT_FILTERS, isFiltered, PERIODS, type DashFilters } from "./filters";

function TenantSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const tenants = tenantsApi.useList(); // platform admins only (the page only renders this for them)
  return (
    <SelectFilter label="Organization" value={value} onChange={onChange} allLabel="All organizations"
      options={(tenants.data ?? []).map((t) => ({ value: t.id, label: t.name }))} />
  );
}

export default function DashboardFilters({ value, onChange }: { value: DashFilters; onChange: (f: DashFilters) => void }) {
  const { data: me } = useMe();
  const regions = regionsApi.useList();
  const set = <K extends keyof DashFilters>(k: K, v: DashFilters[K]) => onChange({ ...value, [k]: v });

  return (
    <FilterBar dirty={isFiltered(value)} onReset={() => onChange(DEFAULT_FILTERS)}>
      {me?.role === "platform_admin" && <TenantSelect value={value.tenant_id} onChange={(v) => set("tenant_id", v)} />}
      {!me?.region_id && (
        <SelectFilter label="Region" value={value.region_id} onChange={(v) => set("region_id", v)} allLabel="All regions"
          options={(regions.data ?? []).map((r) => ({ value: r.id, label: r.name }))} />
      )}
      <SelectFilter label="Gender" value={value.gender} onChange={(v) => set("gender", v as DashFilters["gender"])} allLabel="All genders"
        options={[{ value: "female", label: "Female" }, { value: "male", label: "Male" }, { value: "other", label: "Other / unspecified" }]} />
      <SelectFilter label="Period" value={value.period === "all" ? "" : value.period} allLabel="All time"
        onChange={(v) => onChange({ ...value, period: (v || "all") as DashFilters["period"], date_from: "", date_to: "" })}
        options={PERIODS} />
      {value.period === "custom" && (
        <>
          <DateFilter label="From" value={value.date_from} onChange={(v) => set("date_from", v)} />
          <DateFilter label="To" value={value.date_to} onChange={(v) => set("date_to", v)} />
        </>
      )}
    </FilterBar>
  );
}
