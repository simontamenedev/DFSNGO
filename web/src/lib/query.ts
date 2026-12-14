import { z } from "zod";

/** Mirrors the API's `Page[T]` (app/services/search.py). */
export const pageSchema = <S extends z.ZodTypeAny>(item: S) =>
  z.object({ items: z.array(item), total: z.number(), page: z.number(), page_size: z.number(), pages: z.number() });
export type Page<T> = { items: T[]; total: number; page: number; page_size: number; pages: number };

export type FilterParams = Record<string, string | string[] | undefined>;
export type ListParams = {
  q?: string;
  sort?: string;        // "-created_at,name"
  page?: number;        // 1-based
  page_size?: number;
  filters?: FilterParams; // field=value (repeat = OR), field__op=value
};

export function toQueryString(p?: ListParams): string {
  const sp = new URLSearchParams();
  if (p?.q?.trim()) sp.set("q", p.q.trim());
  if (p?.sort) sp.set("sort", p.sort);
  if (p?.page) sp.set("page", String(p.page));
  if (p?.page_size) sp.set("page_size", String(p.page_size));
  for (const [k, v] of Object.entries(p?.filters ?? {})) {
    for (const x of Array.isArray(v) ? v : v === undefined ? [] : [v]) if (x !== "") sp.append(k, x);
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}