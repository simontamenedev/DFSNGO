"use client";
import { AdvancedMarker, APIProvider, Map, Pin } from "@vis.gl/react-google-maps";
import { DEFAULT_BRAND, ETHIOPIA_CENTER, GOOGLE_MAP_ID, GOOGLE_MAPS_API_KEY } from "@/lib/constants";
import { MapsUnavailable } from "./RegionMap";

/** Click the map or drag the pin to set a region's coordinates. */
export default function LocationPicker({
  latitude, longitude, onChange, height = 280,
}: {
  latitude?: number | null; longitude?: number | null; onChange: (lat: number, lng: number) => void; height?: number;
}) {
  if (!GOOGLE_MAPS_API_KEY) return <MapsUnavailable height={height} />;
  const has = typeof latitude === "number" && typeof longitude === "number" && !Number.isNaN(latitude) && !Number.isNaN(longitude);
  const round = (n: number) => Math.round(n * 1e5) / 1e5;

  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY}>
      <div style={{ height }} className="overflow-hidden rounded-lg border border-black/10">
        <Map
          mapId={GOOGLE_MAP_ID}
          defaultCenter={has ? { lat: latitude, lng: longitude } : ETHIOPIA_CENTER}
          defaultZoom={has ? 8 : 5.5}
          gestureHandling="greedy"
          disableDefaultUI
          zoomControl
          onClick={(e) => e.detail.latLng && onChange(round(e.detail.latLng.lat), round(e.detail.latLng.lng))}
        >
          {has && (
            <AdvancedMarker
              position={{ lat: latitude, lng: longitude }}
              draggable
              onDragEnd={(e) => e.latLng && onChange(round(e.latLng.lat()), round(e.latLng.lng()))}
            >
              <Pin background={DEFAULT_BRAND.primary} borderColor="#fff" glyphColor="#fff" />
            </AdvancedMarker>
          )}
        </Map>
      </div>
    </APIProvider>
  );
}
