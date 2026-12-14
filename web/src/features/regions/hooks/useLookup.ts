"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type LookupRow = { id: string; tenant_id?: string | null; name?: string; full_name?: string; code?: string };

/**
 * Options for a <select> or a filter group. Accepts both response shapes:
 * a plain array (tenants, funds, regions) or the paged envelope (donors, programs, beneficiaries).
 */
export function useLookup(path: string, o: { paged?: boolean; sort?: string; enabled?: boolean } = {}) {
  const paged = o.paged ?? true;
  return useQuery({
    queryKey: ["lookup", path, paged, o.sort],
    enabled: o.enabled ?? true,
    staleTime: 15_000,
    queryFn: async (): Promise<LookupRow[]> => {
      const qs = paged ? `?page_size=200${o.sort ? `&sort=${o.sort}` : ""}` : "";
      const raw = await api<unknown>(`${path}${qs}`);
      return (Array.isArray(raw) ? raw : (raw as { items?: LookupRow[] }).items ?? []) as LookupRow[];
    },
  });
}

export const lookupLabel = (r: LookupRow) => r.name ?? r.full_name ?? r.code ?? r.id;
