"use client";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";
import { HistoryItem, historyItemSchema } from "@/app/lib/shapes";

/** key must equal the resource key (e.g. "contributions") so create/update/delete refresh an open detail. */
export function useDetailQuery<S extends z.ZodTypeAny>(key: string, path: string, schema: S, id: string | null) {
  return useQuery({
    queryKey: [key, "detail", id],
    enabled: !!id,
    queryFn: () => api<z.infer<S>>(`${path}/${id}`, { schema }),
  });
}

export function useHistoryQuery(key: string, path: string, id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: [key, "history", id],
    enabled: !!id && enabled,
    queryFn: () => api<HistoryItem[]>(`${path}/${id}/history`, { schema: z.array(historyItemSchema) }),
  });
}
