"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AdvancedMarker, APIProvider, InfoWindow, Map, Pin, Polygon, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { DEFAULT_BRAND, ETHIOPIA_CENTER, ETHIOPIA_ZOOM, GOOGLE_MAP_ID, GOOGLE_MAPS_API_KEY } from "@/lib/constants";


const MAP_ID = GOOGLE_MAP_ID || "DEMO_MAP_ID"; // AdvancedMarker requires a Map ID

export type MapBounds = { south: number; north: number; west: number; east: number };

export type MapRegion = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  /** Secondary line under the name (e.g. Amharic name). */
  subtitle?: string;
  /** Rows shown in the marker's info window. */
  details?: { label: string; value: string }[];
  /** Adds a "View details" link to the info window. */
  href?: string;
  /** Drawn as an outline and used to frame the region when selected. */
  bounds?: MapBounds | null;
  /** Dimmed marker = no activity in the current filter. */
  muted?: boolean;
  /** 0..1 – makes busier regions a little bigger. */
  weight?: number;
};

export function MapsUnavailable({ height }: { height: number }) {
  return (
    <div style={{ height }} className="grid place-items-center rounded-lg border border-dashed border-black/20 bg-black/[0.02] p-6 text-center text-sm text-black/60">
      <p>
        Add <code className="rounded bg-black/5 px-1">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to <code className="rounded bg-black/5 px-1">.env.local</code> to show the map.
      </p>
    </div>
  );
}

/** Frames the selected region (box, else point); with no selection, frames every region. */
function Viewport({ regions, selected }: { regions: MapRegion[]; selected?: MapRegion }) {
  const map = useMap();
  const core = useMapsLibrary("core");
  const key = `${selected?.id ?? ""}|${regions.map((r) => `${r.id}:${r.latitude},${r.longitude}`).join("|")}`;

  useEffect(() => {
    if (!map || !core) return;
    if (selected?.bounds) return void map.fitBounds(selected.bounds, 48);
    if (selected) {
      map.panTo({ lat: selected.latitude, lng: selected.longitude });
      if ((map.getZoom() ?? 0) < 8) map.setZoom(8);
      return;
    }
    if (regions.length === 0) { map.setCenter(ETHIOPIA_CENTER); map.setZoom(ETHIOPIA_ZOOM); return; }
    if (regions.length === 1) { map.setCenter({ lat: regions[0].latitude, lng: regions[0].longitude }); map.setZoom(8); return; }
    const bounds = new core.LatLngBounds();
    regions.forEach((r) => bounds.extend({ lat: r.latitude, lng: r.longitude }));
    map.fitBounds(bounds, 56);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, core, key]);
  return null;
}

export default function RegionMap({
  regions, selectedId, onSelect, color = DEFAULT_BRAND.primary, height = 420, showInfo = true,
}: {
  regions: MapRegion[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  color?: string;
  height?: number;
  /** Open the info window for the selected region (turn off on a detail page). */
  showInfo?: boolean;
}) {
  const [internal, setInternal] = useState<string | null>(null);
  const selected = selectedId !== undefined ? selectedId : internal;
  const select = (id: string | null) => (onSelect ? onSelect(id) : setInternal(id));
  const active = regions.find((r) => r.id === selected);

  const outline = useMemo(() => {
    const b = active?.bounds;
    return b
      ? [{ lat: b.north, lng: b.west }, { lat: b.north, lng: b.east }, { lat: b.south, lng: b.east }, { lat: b.south, lng: b.west }]
      : null;
  }, [active]);

  if (!GOOGLE_MAPS_API_KEY) return <MapsUnavailable height={height} />;

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
      <div style={{ height }} className="overflow-hidden rounded-lg border border-black/10">
        <Map
          mapId={MAP_ID}
          defaultCenter={ETHIOPIA_CENTER}
          defaultZoom={ETHIOPIA_ZOOM}
          gestureHandling="cooperative"
          disableDefaultUI
          zoomControl
          onClick={() => select(null)}
        >
          <Viewport regions={regions} selected={active} />

          {outline && (
            <Polygon
              paths={outline}
              strokeColor={color}
              strokeOpacity={0.9}
              strokeWeight={2}
              fillColor={color}
              fillOpacity={0.08}
              clickable={false}
            />
          )}

          {regions.map((r) => (
            <AdvancedMarker
              key={r.id}
              position={{ lat: r.latitude, lng: r.longitude }}
              title={r.name}
              onClick={() => select(r.id)}
              zIndex={r.id === selected ? 10 : 1}
            >
              <Pin
                background={r.muted ? "#9ca3af" : color}
                borderColor="#ffffff"
                glyphColor="#ffffff"
                scale={0.9 + (r.weight ?? 0) * 0.6}
              />
            </AdvancedMarker>
          ))}

          {showInfo && active && (
            <InfoWindow
              position={{ lat: active.latitude, lng: active.longitude }}
              pixelOffset={[0, -40]}
              onCloseClick={() => select(null)}
              headerContent={<strong>{active.name}</strong>}
            >
              <div className="min-w-40 text-sm">
                {active.subtitle && <p className="mb-1 text-black/60">{active.subtitle}</p>}
                <dl className="space-y-1">
                  {(active.details ?? []).map((d) => (
                    <div key={d.label} className="flex justify-between gap-4">
                      <dt className="text-black/60">{d.label}</dt>
                      <dd className="font-medium">{d.value}</dd>
                    </div>
                  ))}
                </dl>
                {active.href && (
                  <Link href={active.href} className="mt-2 inline-block font-medium underline">View details →</Link>
                )}
              </div>
            </InfoWindow>
          )}
        </Map>
      </div>
    </APIProvider>
  );
}