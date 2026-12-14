import type { MapRegion } from "@/components/maps/RegionMap";
import { hasBox, hasPoint, type Region } from "../../features/regions/regionSchemas";

export function toMapRegion(r: Region): MapRegion | null {
  if (!hasPoint(r)) return null;
  return {
    id: r.id,
    name: r.name,
    latitude: r.latitude!,
    longitude: r.longitude!,
    subtitle: r.name_am ?? undefined,
    href: `/regions/${r.id}`,
    details: [
      { label: "Code", value: r.code },
      ...(r.capital ? [{ label: "Capital", value: r.capital }] : []),
      { label: "Centre", value: `${r.latitude!.toFixed(4)}, ${r.longitude!.toFixed(4)}` },
    ],
    bounds: hasBox(r) ? { south: r.south_lat!, north: r.north_lat!, west: r.west_lon!, east: r.east_lon! } : null,
  };
}

export const toMapRegions = (regions: Region[]): MapRegion[] =>
  regions.flatMap((r) => { const m = toMapRegion(r); return m ? [m] : []; });