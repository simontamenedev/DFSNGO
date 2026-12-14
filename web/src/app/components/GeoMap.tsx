"use client";
import { useEffect, useState } from "react";
import { APIProvider, Map, AdvancedMarker, InfoWindow, Pin, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { Project,money } from "../lib/data";


const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "AIzaSyDOOsHW2T6u9p359fyleCP4LkSa_wQ9Z84";
const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "AIzaSyDOOsHW2T6u9p359fyleCP4LkSa_wQ9Z84"; // AdvancedMarker needs a mapId
const CENTER = { lat: 9.1, lng: 40.5 };
type Props = { projects: Project[]; color: string; colorOf?: (p: Project) => string };

function FitBounds({ projects }: { projects: Project[] }) {
  const map = useMap();
  const core = useMapsLibrary("core");
  useEffect(() => {
    if (!map || !core || projects.length === 0) return;
    if (projects.length === 1) { map.setCenter({ lat: projects[0].lat, lng: projects[0].lng }); map.setZoom(8); return; }
    const b = new core.LatLngBounds();
    projects.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
    map.fitBounds(b, 64);
  }, [map, core, projects]);
  return null;
}

export default function GeoMap({ projects, color, colorOf }: Props) {
  const [selected, setSelected] = useState<Project | null>(null);
  const [satellite, setSatellite] = useState(false);
  const pick = (p: Project) => colorOf?.(p) ?? color;

  if (!KEY) {
    // Fallback when no API key is set: plot projects on a plain lat/lng grid.
    return (
      <div className="relative h-[460px] w-full overflow-hidden rounded-lg border border-black/10 bg-white">
        <div className="absolute inset-0 opacity-40" style={{ backgroundImage: "linear-gradient(#0001 1px,transparent 1px),linear-gradient(90deg,#0001 1px,transparent 1px)", backgroundSize: "40px 40px" }} />
        {projects.map((p) => (
          <div key={p.id} title={`${p.name} – ${p.region}`} className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
            style={{ left: `${((p.lng - 33) / 15) * 100}%`, top: `${(1 - (p.lat - 3) / 12) * 100}%`, background: pick(p) }} />
        ))}
        <p className="absolute bottom-3 left-3 rounded bg-white/90 px-3 py-1.5 text-sm">
          Preview only. Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> for Google Maps.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[460px] w-full overflow-hidden rounded-lg">
      <APIProvider apiKey={KEY}>
        <Map
          style={{ width: "100%", height: "100%" }}
          defaultCenter={CENTER}
          defaultZoom={6}
          mapId={MAP_ID}
          mapTypeId={satellite ? "hybrid" : "roadmap"}
          gestureHandling="greedy"
          onClick={() => setSelected(null)}
        >
          <FitBounds projects={projects} />
          {projects.map((p) => (
            <AdvancedMarker key={p.id} position={{ lat: p.lat, lng: p.lng }} title={p.name} onClick={() => setSelected(p)}>
              <Pin background={pick(p)} borderColor="#fff" glyphColor="#fff" scale={p.budget > 800000 ? 1.3 : 1} />
            </AdvancedMarker>
          ))}
          {selected && (
            <InfoWindow position={{ lat: selected.lat, lng: selected.lng }} pixelOffset={[0, -40]} onCloseClick={() => setSelected(null)}>
              <div className="max-w-[220px] p-1 text-xs text-gray-800">
                <p className="text-sm font-semibold">{selected.name}</p>
                <p className="text-gray-600">{selected.region} · {selected.status}</p>
                <p className="mt-1">{money(selected.spent)} of {money(selected.budget)} · {selected.progress}% complete</p>
              </div>
            </InfoWindow>
          )}
        </Map>
      </APIProvider>
      <button onClick={() => setSatellite((s) => !s)} className="absolute left-3 top-3 rounded bg-white px-3 py-1.5 text-sm font-medium shadow">
        {satellite ? "Map view" : "Satellite view"}
      </button>
    </div>
  );
}