"use client";
// app/(app)/dashboard/page.tsx
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { programsApi, regionsApi, tenantsApi } from "@/hooks/resources";
import { useMe } from "@/hooks/useAuth";
import { Card, PageHeader, StatCard } from "@/components/ui/Card";
import BranchImpactMap from "@/components/ui/BranchImpactMap";
import { inputCls } from "@/components/ui/Field";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import { summarySchema, type Summary } from "@/lib/schemas";

type Slice = Summary["by_region"][number];

const BRAND = "var(--brand)";
const BRAND2 = "var(--brand2)";
const SEX_COLOR: Record<string, string> = { male: "#2563eb", female: "#db2777", unknown: "#9ca3af" };
const STATUS_COLOR: Record<string, string> = {
  draft: "#9ca3af", pending: "#f59e0b", approved: "#3b82f6", rejected: "#ef4444", disbursed: "#10b981", failed: "#b91c1c",
};
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const compact = (v: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(v);
const short = (s: string) => (s.length > 16 ? `${s.slice(0, 15)}…` : s);
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { month: "short" });

function ChartCard({ title, hint, empty, className, children }: {
  title: string; hint?: string; empty?: boolean; className?: string; children: ReactNode;
}) {
  return (
    <Card className={className}>
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="text-xs text-black/50">{hint}</p>}
      <div className="mt-4 h-64">
        {empty ? <p className="grid h-full place-items-center text-sm text-black/50">No data yet.</p> : (
          <ResponsiveContainer width="100%" height="100%">{children as React.ReactElement}</ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

/** Tooltip for charts whose rows are Slices: people, payments and amount. */
function SliceTip({ active, payload, currency }: { active?: boolean; payload?: { payload: Slice }[]; currency: string }) {
  const s = active ? payload?.[0]?.payload : undefined;
  if (!s) return null;
  return (
    <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow">
      <p className="mb-1 font-semibold">{cap(s.label)}</p>
      <p>{s.beneficiaries.toLocaleString()} beneficiaries</p>
      <p>{s.disbursements.toLocaleString()} payments</p>
      <p className="tabular-nums">{money(s.amount, currency)}</p>
    </div>
  );
}

export default function DashboardPage() {
  const { data: me } = useMe();
  const isPlatform = me?.role === "platform_admin";
  const [tenantId, setTenantId] = useState("");
  const [programId, setProgramId] = useState("");
  const [regionId, setRegionId] = useState("");

  const tenants = tenantsApi.useAll(isPlatform);
  // Tenant users are always limited to their own organization by the API; only platform admins choose one.
  const scopeTenant = isPlatform && tenantId ? tenantId : undefined;
  const selectedTenant = tenants.data?.find((t) => t.id === scopeTenant);
  const currency = (isPlatform ? selectedTenant?.default_currency : me?.tenant?.default_currency) ?? "ETB";
  // platform admins use the dropdown; everyone else uses their own organization
const programTenant = isPlatform ? scopeTenant : me?.tenant?.id;
const programs = programsApi.useAll(!!me, { tenant_id: programTenant });
  const regions = regionsApi.useAll(true);

  const { data, isPending, error } = useQuery({
    queryKey: ["dashboard-summary", scopeTenant, programId, regionId, currency],
    enabled: !!me,
    placeholderData: (prev) => prev, // keep the charts on screen while a filter reloads
    queryFn: () => {
      const qs = new URLSearchParams({ currency });
      if (scopeTenant) qs.set("tenant_id", scopeTenant);
      if (programId) qs.set("program_id", programId);
      if (regionId) qs.set("region_id", regionId);
      return api<Summary>(`/dashboard/summary?${qs}`, { schema: summarySchema });
    },
  });

  const regionLocked = me?.region_id != null;
  const reachPct = data && data.beneficiaries_registered > 0
    ? Math.round((data.beneficiaries_reached / data.beneficiaries_registered) * 100) : null;
  const sexTotal = data?.by_sex.reduce((t, s) => t + s.beneficiaries, 0) ?? 0;
  const ageHasData = data?.by_age.some((a) => a.male + a.female + a.unknown > 0) ?? false;

  return (
    <>
      <PageHeader
        title={me?.tenant ? me.tenant.name : selectedTenant?.name ?? "All organizations"}
        subtitle={
          me?.region_name ? `Showing ${me.region_name} only`
          : data?.tenants_count != null && !scopeTenant ? `${data.tenants_count} organizations` : undefined
        }
      />

      <div className="mb-4 flex flex-wrap gap-3">
        {isPlatform && (
          <select
            aria-label="Filter by organization" value={tenantId} className={`${inputCls} max-w-56`}
            onChange={(e) => { setTenantId(e.target.value); setProgramId(""); }} // the old program belongs to another organization
          >
            <option value="">All organizations</option>
            {(tenants.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
        <select aria-label="Filter by program" value={programId} onChange={(e) => setProgramId(e.target.value)} className={`${inputCls} max-w-56`}>
          <option value="">All programs</option>
          {(programs.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {!regionLocked && (
          <select aria-label="Filter by region" value={regionId} onChange={(e) => setRegionId(e.target.value)} className={`${inputCls} max-w-56`}>
            <option value="">All regions</option>
            {(regions.data ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        )}
        {(tenantId || programId || regionId) && (
          <button className="text-sm underline" onClick={() => { setTenantId(""); setProgramId(""); setRegionId(""); }}>
            Clear filters
          </button>
        )}
      </div>

      {isPending && <p className="text-black/50">Loading…</p>}
      {error && <p role="alert" className="text-red-600">{error.message}</p>}

      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="Money received" value={money(data.contributions_total, currency)} />
            <StatCard label="Budget allocated" value={money(data.allocated_total, currency)} />
            <StatCard label="Aid delivered" value={money(data.disbursed_total, currency)} />
            <StatCard
              label={reachPct != null ? `Beneficiaries reached (${reachPct}%)` : "Beneficiaries reached"}
              value={`${data.beneficiaries_reached.toLocaleString()} of ${data.beneficiaries_registered.toLocaleString()}`}
            />
            <StatCard label={`Pending payments (${data.pending_count})`} value={money(data.pending_total, currency)} />
          </div>

          <Card>
            <h2 className="font-semibold">Where aid is delivered</h2>
            <p className="mb-4 text-xs text-black/50">Branches, sized by aid delivered through them. Click a pin for details.</p>
            <BranchImpactMap points={data.branch_points} currency={currency} />
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <ChartCard title="Aid delivered per month" hint="Last 12 months" className="lg:col-span-2">
              <AreaChart data={data.by_month} margin={{ left: 0, right: 8 }}>
                <defs>
                  <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} />
                <YAxis tickFormatter={compact} width={48} tickLine={false} axisLine={false} />
                <Tooltip
                  labelFormatter={(m) => monthLabel(String(m))}
                  formatter={(v, name) => (name === "amount" ? [money(Number(v), currency), "Delivered"] : [String(v), "Payments"])}
                />
                <Area type="monotone" dataKey="amount" stroke={BRAND} strokeWidth={2} fill="url(#trend)" />
              </AreaChart>
            </ChartCard>

            <ChartCard title="Beneficiaries by sex" hint="People who received aid" empty={sexTotal === 0}>
              <PieChart>
                <Pie data={data.by_sex} dataKey="beneficiaries" nameKey="label" innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {data.by_sex.map((s) => <Cell key={s.label} fill={SEX_COLOR[s.label] ?? "#9ca3af"} />)}
                </Pie>
                <Tooltip content={<SliceTip currency={currency} />} />
                <Legend formatter={(v) => cap(String(v))} />
              </PieChart>
            </ChartCard>

            <ChartCard title="Beneficiaries by age range and sex" hint="Add dates of birth to improve this chart" empty={!ageHasData} className="lg:col-span-2">
              <BarChart data={data.by_age}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} />
                <YAxis allowDecimals={false} width={40} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v, name) => [Number(v).toLocaleString(), cap(String(name))]} />
                <Legend formatter={(v) => cap(String(v))} />
                <Bar dataKey="male" stackId="a" fill={SEX_COLOR.male} />
                <Bar dataKey="female" stackId="a" fill={SEX_COLOR.female} />
                <Bar dataKey="unknown" stackId="a" fill={SEX_COLOR.unknown} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard title="Payments by status" empty={data.by_status.length === 0}>
              <PieChart>
                <Pie data={data.by_status} dataKey="disbursements" nameKey="label" innerRadius={55} outerRadius={85} paddingAngle={2}>
                  {data.by_status.map((s) => <Cell key={s.label} fill={STATUS_COLOR[s.label] ?? "#9ca3af"} />)}
                </Pie>
                <Tooltip content={<SliceTip currency={currency} />} />
                <Legend formatter={(v) => cap(String(v))} />
              </PieChart>
            </ChartCard>

            <ChartCard title="Allocated vs delivered by program" hint="Top 10 programs by amount delivered" empty={data.by_program.length === 0} className="lg:col-span-2">
              <BarChart data={data.by_program} layout="vertical" margin={{ left: 8, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={compact} tickLine={false} />
                <YAxis type="category" dataKey="code" width={80} tickLine={false} />
                <Tooltip formatter={(v, name) => [money(Number(v), currency), cap(String(name))]} labelFormatter={(_, p) => p?.[0]?.payload?.name ?? ""} />
                <Legend formatter={(v) => cap(String(v))} />
                <Bar dataKey="allocated" fill={BRAND2} radius={[0, 4, 4, 0]} />
                <Bar dataKey="disbursed" fill={BRAND} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard title="Aid delivered by region" hint="Region of the program" empty={data.by_region.length === 0}>
              <BarChart data={data.by_region} layout="vertical" margin={{ left: 8, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={compact} tickLine={false} />
                <YAxis type="category" dataKey="label" width={96} tickFormatter={short} tickLine={false} />
                <Tooltip content={<SliceTip currency={currency} />} />
                <Bar dataKey="amount" fill={BRAND} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ChartCard>

            <ChartCard title="Aid delivered by branch" hint="Top 8" empty={data.by_branch.length === 0}>
              <BarChart data={data.by_branch} layout="vertical" margin={{ left: 8, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" tickFormatter={compact} tickLine={false} />
                <YAxis type="category" dataKey="label" width={96} tickFormatter={short} tickLine={false} />
                <Tooltip content={<SliceTip currency={currency} />} />
                <Bar dataKey="amount" fill={BRAND2} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ChartCard>

            <Card className="overflow-x-auto lg:col-span-2">
              <h2 className="mb-3 font-semibold">Programs</h2>
              {data.by_program.length === 0 ? <p className="text-sm text-black/50">No programs yet.</p> : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs uppercase tracking-wide text-black/50">
                      <th className="py-2 pr-3">Program</th><th className="pr-3">Region</th>
                      <th className="pr-3 text-right">People</th><th className="pr-3 text-right">Payments</th>
                      <th className="pr-3 text-right">Allocated</th><th className="pr-3 text-right">Delivered</th>
                      <th className="w-28">Used</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.by_program.map((p) => {
                      const pct = p.allocated > 0 ? Math.min(100, Math.round((p.disbursed / p.allocated) * 100)) : null;
                      return (
                        <tr key={p.id} className="border-t border-black/5">
                          <td className="py-2 pr-3"><p className="font-medium">{p.name}</p><p className="text-xs text-black/50">{p.code}</p></td>
                          <td className="pr-3">{p.region ?? "—"}</td>
                          <td className="pr-3 text-right tabular-nums">{p.beneficiaries.toLocaleString()}</td>
                          <td className="pr-3 text-right tabular-nums">{p.disbursements.toLocaleString()}</td>
                          <td className="pr-3 text-right tabular-nums">{money(p.allocated, currency)}</td>
                          <td className="pr-3 text-right tabular-nums">{money(p.disbursed, currency)}</td>
                          <td>
                            {pct == null ? "—" : (
                              <div className="flex items-center gap-2">
                                <div className="h-2 flex-1 rounded bg-black/10"><div className="h-2 rounded bg-[var(--brand)]" style={{ width: `${pct}%` }} /></div>
                                <span className="w-9 text-right text-xs tabular-nums">{pct}%</span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}