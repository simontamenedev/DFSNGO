"use client";
// components/ui/BranchImpactMap.tsx
import { useEffect, useMemo, useState } from "react";
import { APIProvider, AdvancedMarker, InfoWindow, Map, Pin, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { money } from "@/lib/format";
import type { BranchPoint } from "@/lib/schemas";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "AIzaSyDOOsHW2T6u9p359fyleCP4LkSa_wQ9Z84";
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "AIzaSyDOOsHW2T6u9p359fyleCP4LkSa_wQ9Z84"; 
const CENTER = { lat: 9.1, lng: 40.5 }; // Ethiopia
const REACHED = "#059669";
const IDLE = "#9ca3af";

function FitBounds({ points }: { points: BranchPoint[] }) {
  const map = useMap();
  const core = useMapsLibrary("core");
  useEffect(() => {
    if (!map || !core || points.length === 0) return;
    if (points.length === 1) { map.setCenter({ lat: points[0]!.latitude, lng: points[0]!.longitude }); map.setZoom(9); return; }
    const bounds = new core.LatLngBounds();
    points.forEach((p) => bounds.extend({ lat: p.latitude, lng: p.longitude }));
    map.fitBounds(bounds, 48);
  }, [map, core, points]);
  return null;
}

export default function BranchImpactMap({ points, currency, loading }: { points: BranchPoint[]; currency: string; loading?: boolean }) {
  const [selected, setSelected] = useState<BranchPoint | null>(null);
  const [satellite, setSatellite] = useState(false);

  const max = useMemo(() => Math.max(1, ...points.map((p) => p.amount)), [points]);
  const reached = points.filter((p) => p.amount > 0).length;
  // Bigger pin = more aid delivered through that branch.
  const scale = (p: BranchPoint) => (p.amount > 0 ? 1 + 0.9 * Math.sqrt(p.amount / max) : 0.8);
  const color = (p: BranchPoint) => (p.amount > 0 ? REACHED : IDLE);

  const shell = "relative h-[380px] w-full overflow-hidden rounded-xl border border-black/10 bg-white";
  if (loading) return <div className={`${shell} animate-pulse bg-black/[0.06]`} aria-busy />;
  if (points.length === 0) {
    return <div className={`${shell} grid place-items-center text-sm text-black/50`}>No branches with coordinates match these filters.</div>;
  }

  const legend = (
    <div className="absolute bottom-3 right-3 space-y-1 rounded bg-white/90 px-3 py-2 text-xs shadow">
      <p className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: REACHED }} />Delivered aid (bigger = more)</p>
      <p className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: IDLE }} />No aid delivered yet</p>
      <p className="text-black/60">{reached} of {points.length} branches active in this view</p>
    </div>
  );

  if (!KEY) {
    return (
      <div className={shell}>
        <div className="absolute inset-0 opacity-40" style={{ backgroundImage: "linear-gradient(#0001 1px,transparent 1px),linear-gradient(90deg,#0001 1px,transparent 1px)", backgroundSize: "40px 40px" }} />
        {points.map((p) => (
          <div key={p.id} title={`${p.name}: ${money(p.amount, currency)}`}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
            style={{ left: `${((p.longitude - 33) / 15) * 100}%`, top: `${(1 - (p.latitude - 3) / 12) * 100}%`,
              width: 10 * scale(p), height: 10 * scale(p), background: color(p) }} />
        ))}
        <p className="absolute bottom-3 left-3 rounded bg-white/90 px-3 py-1.5 text-sm">
          Preview only. Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> for Google Maps.
        </p>
        {legend}
      </div>
    );
  }

  return (
    <div className={shell}>
      <APIProvider apiKey={KEY}>
        <Map style={{ width: "100%", height: "100%" }} defaultCenter={CENTER} defaultZoom={6} mapId={MAP_ID}
          mapTypeId={satellite ? "hybrid" : "roadmap"} gestureHandling="greedy" onClick={() => setSelected(null)}>
          <FitBounds points={points} />
          {points.map((p) => (
            <AdvancedMarker key={p.id} position={{ lat: p.latitude, lng: p.longitude }} title={p.name}
              zIndex={p.amount > 0 ? 2 : 1} onClick={() => setSelected(p)}>
              <Pin background={color(p)} borderColor="#fff" glyphColor="#fff" scale={scale(p)} />
            </AdvancedMarker>
          ))}
          {selected && (
            <InfoWindow position={{ lat: selected.latitude, lng: selected.longitude }} pixelOffset={[0, -40]} onCloseClick={() => setSelected(null)}>
              <div className="max-w-[230px] p-1 text-xs text-gray-800">
                <p className="text-sm font-semibold">{selected.name}</p>
                <p className="text-gray-600">{selected.code} · {selected.region}{selected.is_active ? "" : " · Inactive"}</p>
                <p className="mt-1">{selected.beneficiaries.toLocaleString()} beneficiaries · {selected.disbursements.toLocaleString()} payments</p>
                <p className="font-medium">{money(selected.amount, currency)} delivered</p>
              </div>
            </InfoWindow>
          )}
        </Map>
      </APIProvider>
      <button onClick={() => setSatellite((s) => !s)} className="absolute left-3 top-3 rounded bg-white px-3 py-1.5 text-sm font-medium shadow">
        {satellite ? "Map view" : "Satellite view"}
      </button>
      {legend}
    </div>
  );
}