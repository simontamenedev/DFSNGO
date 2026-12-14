export type Ngo = { id: string; name: string; focus: string; brand: string; brand2: string; logo?: string };
export type Project = {
  id: string; ngoId: string; name: string; region: string; lat: number; lng: number;
  budget: number; spent: number; progress: number; status: "Active" | "Delayed" | "Completed";
};

export const NGOS: Ngo[] = [
  { id: "hope", name: "Hope Water Initiative", focus: "Clean water", brand: "#0b5d8a", brand2: "#f2a541" },
  { id: "green", name: "Green Highlands Trust", focus: "Reforestation", brand: "#2f6b3f", brand2: "#c9d65a" },
  { id: "bright", name: "Bright Futures Africa", focus: "Education", brand: "#7a2e5c", brand2: "#3fb8a6" },
];

export const PROJECTS: Project[] = [
  { id: "p1", ngoId: "hope", name: "Borehole network", region: "Oromia", lat: 7.67, lng: 36.83, budget: 1200000, spent: 780000, progress: 65, status: "Active" },
  { id: "p2", ngoId: "hope", name: "Village water points", region: "Somali", lat: 6.74, lng: 44.27, budget: 640000, spent: 610000, progress: 92, status: "Active" },
  { id: "p3", ngoId: "hope", name: "Sanitation upgrade", region: "Afar", lat: 11.76, lng: 41.0, budget: 420000, spent: 150000, progress: 34, status: "Delayed" },
  { id: "p4", ngoId: "green", name: "Highland seedlings", region: "Amhara", lat: 11.6, lng: 37.39, budget: 900000, spent: 540000, progress: 58, status: "Active" },
  { id: "p5", ngoId: "green", name: "Watershed terracing", region: "Tigray", lat: 13.5, lng: 39.47, budget: 750000, spent: 750000, progress: 100, status: "Completed" },
  { id: "p6", ngoId: "green", name: "Community nurseries", region: "SNNPR", lat: 6.85, lng: 37.75, budget: 310000, spent: 95000, progress: 28, status: "Active" },
  { id: "p7", ngoId: "bright", name: "Rural classrooms", region: "Oromia", lat: 8.55, lng: 39.27, budget: 1500000, spent: 990000, progress: 61, status: "Active" },
  { id: "p8", ngoId: "bright", name: "Girls' scholarship fund", region: "Amhara", lat: 12.0, lng: 39.0, budget: 500000, spent: 410000, progress: 80, status: "Active" },
  { id: "p9", ngoId: "bright", name: "Teacher training hub", region: "Addis Ababa", lat: 9.03, lng: 38.74, budget: 280000, spent: 120000, progress: 42, status: "Delayed" },
];

export const money = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3)}K`);