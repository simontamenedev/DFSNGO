"use client";
import { APIProvider, InfoWindow, Map, Marker, useMap } from "@vis.gl/react-google-maps";
import Link from "next/link";
import { useEffect, useMemo } from "react";
import { hasBox, hasPoint, type Region } from "../regionSchemas";

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "AIzaSyDOOsHW2T6u9p359fyleCP4LkSa_wQ9Z84";
// Same bounds the Ethiopost outlet map opens with.
const ETHIOPIA = { south: 3.2, west: 32.5, north: 15.2, east: 48.2 };
const boxOf = (r: Region) => ({ south: r.south_lat!, north: r.north_lat!, west: r.west_lon!, east: r.east_lon! });

/** Frames the selected region (box > point) or, failing that, every located region. */
function Viewport({ regions, selected }: { regions: Region[]; selected?: Region }) {
  const map = useMap();
  // Re-frame only when the geometry changes, not on every parent render.
  const signature = useMemo(
    () => `${selected?.id ?? ""}|${regions.map((r) => `${r.id}:${r.latitude}:${r.longitude}`).join(",")}`,
    [regions, selected],
  );

  useEffect(() => {
    if (!map) return;
    if (selected && hasBox(selected)) return void map.fitBounds(boxOf(selected), 40);
    if (selected && hasPoint(selected)) {
      map.setCenter({ lat: selected.latitude!, lng: selected.longitude! });
      return void map.setZoom(selected.default_zoom);
    }
    const pts = regions.filter(hasPoint);
    if (pts.length > 1) {
      const b = new google.maps.LatLngBounds();
      pts.forEach((r) => b.extend({ lat: r.latitude!, lng: r.longitude! }));
      map.fitBounds(b, 48);
    } else if (pts.length === 1) {
      map.setCenter({ lat: pts[0].latitude!, lng: pts[0].longitude! });
      map.setZoom(pts[0].default_zoom);
    } else {
      map.fitBounds(ETHIOPIA);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, signature]);
  return null;
}

/** Draws the selected region's bounding box. */
function BoundsBox({ region }: { region?: Region }) {
  const map = useMap();
  const box = region && hasBox(region) ? boxOf(region) : null;
  const { south, north, west, east } = box ?? {};
  useEffect(() => {
    if (!map || south === undefined) return;
    const rect = new google.maps.Rectangle({
      map, bounds: { south, north: north!, west: west!, east: east! },
      strokeColor: "#1b4d3e", strokeOpacity: 0.9, strokeWeight: 2,
      fillColor: "#1b4d3e", fillOpacity: 0.08, clickable: false,
    });
    return () => rect.setMap(null);
  }, [map, south, north, west, east]);
  return null;
}

export default function RegionMap({
  regions, selectedId, onSelect, height = 420,
}: {
  regions: Region[];
  selectedId?: string | null;
  onSelect?: (region: Region | null) => void;
  height?: number;
}) {
  const located = regions.filter(hasPoint);
  const selected = regions.find((r) => r.id === selectedId);

  if (!API_KEY) {
    return (
      <div style={{ height }} className="grid place-items-center rounded-2xl border border-dashed border-black/20 bg-white p-6 text-center text-sm text-black/55">
        Set <code className="mx-1 rounded bg-black/5 px-1">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to show the map.
      </div>
    );
  }

  return (
    <div style={{ height }} className="overflow-hidden rounded-2xl border border-black/10 bg-white">
      <APIProvider apiKey={API_KEY}>
        <Map
          defaultBounds={ETHIOPIA}
          gestureHandling="cooperative"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl
          minZoom={5}
          style={{ width: "100%", height: "100%" }}
        >
          <Viewport regions={regions} selected={selected} />
          <BoundsBox region={selected} />
          {located.map((r) => (
            <Marker
              key={r.id}
              position={{ lat: r.latitude!, lng: r.longitude! }}
              title={r.name_am ? `${r.name} · ${r.name_am}` : r.name}
              zIndex={r.id === selectedId ? 10 : 1}
              onClick={() => onSelect?.(r)}
            />
          ))}
          {selected && hasPoint(selected) && onSelect && (
            <InfoWindow position={{ lat: selected.latitude!, lng: selected.longitude! }} onCloseClick={() => onSelect(null)}>
              <div className="min-w-[160px] pr-2 text-sm">
                <p className="font-semibold">{selected.name}</p>
                {selected.name_am && <p className="text-black/60">{selected.name_am}</p>}
                {selected.capital && <p className="mt-1 text-xs text-black/50">Capital: {selected.capital}</p>}
                <p className="text-xs text-black/50">{selected.latitude!.toFixed(4)}, {selected.longitude!.toFixed(4)}</p>
                <Link href={`/regions/${selected.id}`} className="mt-2 inline-block font-medium text-[#1b4d3e]">View details →</Link>
              </div>
            </InfoWindow>
          )}
        </Map>
      </APIProvider>
    </div>
  );
}