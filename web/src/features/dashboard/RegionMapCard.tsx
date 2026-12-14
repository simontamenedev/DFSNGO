"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import RegionMap, { type MapRegion } from "@/components/maps/RegionMap";
import { Card } from "@/components/ui/Card";
import { money } from "@/lib/format";
import type { RegionMetric } from "@/lib/schemas";

/** Map + ranked region list that stay in sync (click either). Used by Dashboard and Regional impact. */
export default function RegionMapCard({
  regions, currency, color, height = 420, title = "Where the work happens", subtitle = "Programs and people reached, by region.",
}: { regions: RegionMetric[]; currency: string; color: string; height?: number; title?: string; subtitle?: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const maxPrograms = Math.max(1, ...regions.map((r) => r.programs));

  const markers = useMemo<MapRegion[]>(
    () =>
      regions
        .filter((r) => r.latitude !== null && r.longitude !== null)
        .map((r) => ({
          id: r.id,
          name: r.name,
          latitude: r.latitude as number,
          longitude: r.longitude as number,
          muted: r.programs === 0 && r.beneficiaries.total === 0,
          weight: r.programs / maxPrograms,
          details: [
            { label: "Programs", value: String(r.programs) },
            { label: "Paid out", value: money(r.disbursed, currency) },
            { label: "People reached", value: String(r.beneficiaries.total) },
            { label: "Female / Male / Other", value: `${r.beneficiaries.female} / ${r.beneficiaries.male} / ${r.beneficiaries.other}` },
          ],
        })),
    [regions, currency, maxPrograms],
  );
  const ranked = [...regions].sort((a, b) => b.programs - a.programs || b.beneficiaries.total - a.beneficiaries.total);
  const unplaced = regions.filter((r) => r.latitude === null).length;

  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      <p className="mb-4 text-sm text-black/60">{subtitle}</p>
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <RegionMap regions={markers} selectedId={selected} onSelect={setSelected} color={color} height={height} />
        <ul style={{ maxHeight: height }} className="divide-y divide-black/5 overflow-y-auto pr-1" aria-label="Regions">
          {ranked.length === 0 && <li className="py-6 text-sm text-black/50">No regions match these filters.</li>}
          {ranked.map((r, i) => (
            <li key={r.id}>
              <button
                onClick={() => setSelected(r.id === selected ? null : r.id)}
                className={clsx("w-full rounded px-2 py-3 text-left hover:bg-black/5", r.id === selected && "bg-black/5")}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-medium"><span className="mr-2 text-xs text-black/40">{String(i + 1).padStart(2, "0")}</span>{r.name}</span>
                  <span className="text-sm text-black/60">{r.programs} program{r.programs === 1 ? "" : "s"}</span>
                </div>
                <div className="mt-2 flex h-1.5 overflow-hidden rounded bg-black/10" title="Female / Male / Other">
                  {r.beneficiaries.total > 0 && (
                    <>
                      <span style={{ width: `${(r.beneficiaries.female / r.beneficiaries.total) * 100}%`, background: "var(--brand)" }} />
                      <span style={{ width: `${(r.beneficiaries.male / r.beneficiaries.total) * 100}%`, background: "var(--brand2)" }} />
                      <span style={{ width: `${(r.beneficiaries.other / r.beneficiaries.total) * 100}%`, background: "#9ca3af" }} />
                    </>
                  )}
                </div>
                <p className="mt-1 text-xs text-black/50">{r.beneficiaries.total.toLocaleString()} people · {money(r.disbursed, currency)} paid out</p>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {unplaced > 0 && <p className="mt-3 text-xs text-black/50">{unplaced} region(s) have no coordinates yet, so they’re not on the map.</p>}
    </Card>
  );
}
