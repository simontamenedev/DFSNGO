"use client";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/hooks/useAuth";
import { Card, PageHeader, StatCard } from "@/components/ui/Card";
import { summarySchema } from "@/app/lib/schemas";
import { api } from "@/app/lib/api";
import { money } from "@/app/lib/format";

export default function DashboardPage() {
  const { data: me } = useMe();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => api<import("zod").infer<typeof summarySchema>>("/dashboard/summary", { schema: summarySchema }),
  });
  const currency = me?.tenant?.default_currency ?? "ETB";
  const max = Math.max(1, ...(data?.programs_by_region.map((r) => r.programs) ?? []));

  return (
    <>
      <PageHeader
        title={me?.tenant ? me.tenant.name : "All organizations"}
        subtitle={me?.region_name ? `Showing ${me.region_name} only` : undefined}
      />
      {isLoading && <p className="text-black/50">Loading…</p>}
      {error && <p className="text-red-600">{error.message}</p>}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Money received" value={money(data.contributions_total, currency)} />
            <StatCard label="Budget allocated" value={money(data.allocated_total, currency)} />
            <StatCard label="Aid delivered" value={money(data.disbursed_total, currency)} />
            <StatCard label={data.tenants_count !== null ? "Organizations" : "Programs"} value={data.tenants_count ?? data.programs_count} />
          </div>
          <Card className="mt-6 max-w-xl">
            <h2 className="mb-4 font-semibold">Programs by region</h2>
            {data.programs_by_region.length === 0 && <p className="text-sm text-black/50">No programs yet.</p>}
            {data.programs_by_region.map((r) => (
              <div key={r.region} className="mb-3">
                <div className="flex justify-between text-sm"><span>{r.region}</span><span>{r.programs}</span></div>
                <div className="mt-1 h-2 rounded bg-black/10"><div className="h-2 rounded bg-[var(--brand)]" style={{ width: `${(r.programs / max) * 100}%` }} /></div>
              </div>
            ))}
          </Card>
        </>
      )}
    </>
  );
}