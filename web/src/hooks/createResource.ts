// Reusable TanStack Query hooks for any REST collection built on the API's SearchQuery/Page contract.
// List and dropdown responses are NOT validated with zod: rows are rendered exactly as the API returns them.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";
import { type ListParams, type Page, toQueryString } from "@/lib/query";

/** Extra options for dropdown lookups. */
export type AllParams = {
  /** Only rows owned by this organization (the API also pins tenant users to their own tenant). */
  tenant_id?: string | null;
};

export function createResource<S extends z.ZodTypeAny, C extends z.ZodTypeAny, D extends z.ZodTypeAny = S>(opts: {
  key: string;
  path: string;
  schema: S;            // only used for the TypeScript type of a row
  createSchema: C;      // validates what the user types before it is sent
  detailSchema?: D;
  /** The programs API uses PUT with the full body. Use "PATCH" for partial-update endpoints. */
  updateMethod?: "PUT" | "PATCH";
  /** Sort field used by useAll. Defaults to "name"; beneficiaries sort by "full_name". */
  dropdownSort?: string;
}) {
  type Item = z.infer<S>;
  type Detail = z.infer<D>;
  type Input = z.input<C>;

  return {
    key: opts.key,

    /** Server-side paged / searched / filtered / sorted list. Accepts a Page or a bare array. */
    useList(params?: ListParams) {
      return useQuery({
        queryKey: [opts.key, "list", params ?? {}],
        queryFn: async (): Promise<Page<Item>> => {
          const raw = await api<Page<Item> | Item[]>(`${opts.path}${toQueryString(params)}`); // no schema
          if (!Array.isArray(raw)) return raw;
          // Legacy endpoint returning a bare array: page it locally so the table still works.
          const size = params?.page_size ?? (raw.length || 1);
          const page = params?.page ?? 1;
          return {
            items: raw.slice((page - 1) * size, page * size),
            total: raw.length,
            page,
            page_size: size,
            pages: Math.max(1, Math.ceil(raw.length / size)),
          };
        },
        placeholderData: keepPreviousData,
      });
    },

    /** Everything (up to 200) as a plain array, for dropdowns and filter options.
     *  Pass { tenant_id } to look rows up by organization; it is part of the query key, so changing it refetches.
     *  If the params object has a tenant_id key but it is empty, the request is not sent at all. */
    useAll(enabled = true, params?: AllParams) {
      const scoped = !!params && "tenant_id" in params;   // caller wants a tenant-scoped lookup
      const tenantId = params?.tenant_id ?? null;
      return useQuery({
        queryKey: [opts.key, "all", { tenant_id: tenantId }],
        enabled: enabled && (!scoped || !!tenantId),
        staleTime: 60_000,
        queryFn: async (): Promise<Item[]> => {
          const qs = new URLSearchParams({ page_size: "200", sort: opts.dropdownSort ?? "name" });
          if (tenantId) qs.set("tenant_id", tenantId);
          const raw = await api<Page<Item> | Item[]>(`${opts.path}?${qs}`);
          return Array.isArray(raw) ? raw : raw.items;
        },
      });
    },

    useOne(id: string | null, params?: Record<string, string | number>) {
      const qs = params ? `?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}` : "";
      return useQuery({
        queryKey: [opts.key, "one", id, params ?? {}],
        enabled: !!id,
        queryFn: () => api<Detail>(`${opts.path}/${id}${qs}`), // no schema
      });
    },

    useHistory(id: string | null, enabled = true) {
      return useQuery({
        queryKey: [opts.key, "history", id],
        enabled: !!id && enabled,
        retry: false,
        queryFn: () => api<Record<string, unknown>[]>(`${opts.path}/${id}/history`),
      });
    },

    useCreate() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (input: Input) =>
          api<Item>(opts.path, { method: "POST", body: opts.createSchema.parse(input) }),
        onSuccess: () => invalidateAll(qc),
      });
    },

    useUpdate() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
          api<Item>(`${opts.path}/${id}`, { method: opts.updateMethod ?? "PUT", body }),
        onSuccess: () => invalidateAll(qc),
      });
    },

    /** POST /{id}/transition: approve / reject / disburse / fail (the body's `action` says which). */
    useTransition() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
          api<Item>(`${opts.path}/${id}/transition`, { method: "POST", body }),
        onSuccess: () => invalidateAll(qc), // refreshes the list and the open detail
      });
    },

    useRemove() {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: string) => api<null>(`${opts.path}/${id}`, { method: "DELETE" }),
        onSuccess: () => invalidateAll(qc),
      });
    },
  };

  // Changing a region/program/organization also changes dashboards, maps and dropdowns.
  function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
    qc.invalidateQueries({ queryKey: [opts.key] });
    qc.invalidateQueries({ queryKey: ["dashboard-summary"] });
    qc.invalidateQueries({ queryKey: ["regions"] });
    qc.invalidateQueries({ queryKey: ["programs"] });
  }
}