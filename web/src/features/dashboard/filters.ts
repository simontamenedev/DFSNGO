export type DashFilters = {
  tenant_id: string;
  region_id: string;
  gender: "" | "male" | "female" | "other";
  period: "all" | "30d" | "90d" | "ytd" | "custom";
  date_from: string;
  date_to: string;
};

export const DEFAULT_FILTERS: DashFilters = { tenant_id: "", region_id: "", gender: "", period: "all", date_from: "", date_to: "" };

export const PERIODS = [
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "ytd", label: "Year to date" },
  { value: "custom", label: "Custom range" },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function toQuery(f: DashFilters): Record<string, string | undefined> {
  const today = new Date();
  let from: string | undefined;
  let to: string | undefined;
  if (f.period === "30d" || f.period === "90d") {
    const start = new Date(today);
    start.setDate(start.getDate() - (f.period === "30d" ? 30 : 90));
    from = iso(start);
  } else if (f.period === "ytd") {
    from = `${today.getFullYear()}-01-01`;
  } else if (f.period === "custom") {
    from = f.date_from || undefined;
    to = f.date_to || undefined;
  }
  return {
    tenant_id: f.tenant_id || undefined,
    region_id: f.region_id || undefined,
    gender: f.gender || undefined,
    date_from: from,
    date_to: to,
  };
}

export const isFiltered = (f: DashFilters) => JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTERS);
