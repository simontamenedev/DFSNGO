import { z } from "zod";

// Same sanity box the backend (and the outlet map) uses.
export const ET = { lat: [3.2, 15.2], lon: [32.5, 48.2] } as const;

/** Add to your existing User schema in lib/schemas.ts:  permissions: permissionsSchema */
export const permissionsSchema = z.record(z.string(), z.array(z.string())).default({});
export type Permissions = z.infer<typeof permissionsSchema>;

const num = z.number().nullable();
const lat = z.number().min(ET.lat[0], `Must be ≥ ${ET.lat[0]}`).max(ET.lat[1], `Must be ≤ ${ET.lat[1]}`).nullable();
const lon = z.number().min(ET.lon[0], `Must be ≥ ${ET.lon[0]}`).max(ET.lon[1], `Must be ≤ ${ET.lon[1]}`).nullable();
const text = (max: number) => z.string().max(max, `Max ${max} characters`).nullable();

/** What the API returns. */
const nul = <T extends z.ZodTypeAny>(s: T) => s.nullish().transform((v) => v ?? null);

export const regionSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  name_am: nul(z.string()),
  capital: nul(z.string()),
  latitude: nul(z.number()),
  longitude: nul(z.number()),
  south_lat: nul(z.number()),
  north_lat: nul(z.number()),
  west_lon: nul(z.number()),
  east_lon: nul(z.number()),
  default_zoom: z.number().default(7),
  area_km2: nul(z.number()),
  population: nul(z.number()),
  description: nul(z.string()),
  created_at: z.string().nullish(),
  updated_at: z.string().nullish(),
  program_count: z.number().optional(),
  user_count: z.number().optional(),
});
export type Region = z.infer<typeof regionSchema>;

/** Form schema (react-hook-form). Empty inputs become null via setValueAs in the form. */
export const regionFormSchema = z
  .object({
    code: z.string().min(2, "At least 2 characters").max(10).regex(/^[A-Za-z0-9-]+$/, "Letters, numbers and dashes only"),
    name: z.string().min(2, "At least 2 characters").max(120),
    name_am: text(120),
    capital: text(120),
    latitude: lat,
    longitude: lon,
    south_lat: lat,
    north_lat: lat,
    west_lon: lon,
    east_lon: lon,
    default_zoom: z.number().int().min(1).max(20),
    area_km2: z.number().positive("Must be greater than 0").nullable(),
    population: z.number().int("Whole number").min(0).nullable(),
    description: text(2000),
  })
  .superRefine((v, ctx) => {
    const add = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if ((v.latitude === null) !== (v.longitude === null)) {
      add(v.latitude === null ? "latitude" : "longitude", "Latitude and longitude go together");
    }
    const box = [v.south_lat, v.north_lat, v.west_lon, v.east_lon];
    if (box.some((b) => b !== null)) {
      if (box.some((b) => b === null)) return add("south_lat", "Fill all four bounding-box edges (or none)");
      if (v.south_lat! >= v.north_lat!) add("north_lat", "North must be greater than south");
      if (v.west_lon! >= v.east_lon!) add("east_lon", "East must be greater than west");
      if (v.latitude !== null && v.longitude !== null &&
        !(v.south_lat! <= v.latitude && v.latitude <= v.north_lat! && v.west_lon! <= v.longitude && v.longitude <= v.east_lon!)) {
        add("latitude", "Centre point must be inside the bounding box");
      }
    }
  });
export type RegionFormValues = z.infer<typeof regionFormSchema>;

export type RegionHistory = {
  id: string;
  action: string;
  user_name: string | null;
  created_at: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
};

export const hasPoint = (r: Pick<Region, "latitude" | "longitude">) => r.latitude !== null && r.longitude !== null;
export const hasBox = (r: Region) => [r.south_lat, r.north_lat, r.west_lon, r.east_lon].every((v) => v !== null);