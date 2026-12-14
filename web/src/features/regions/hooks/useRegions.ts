"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api"; // assumed: api<T>(path, { method?, body? }) -> Promise<T>
import { regionSchema, type Region, type RegionFormValues, type RegionHistory } from "../regionSchemas";

const KEY = ["regions"] as const;

export const useRegions = () =>
  useQuery({
    queryKey: KEY,
    retry: false,
    queryFn: async () => regionSchema.array().parse(await api<unknown>("/regions")),
  });

export const useRegion = (id: string | undefined) =>
  useQuery({
    queryKey: [...KEY, id],
    enabled: !!id,
    queryFn: async () => regionSchema.parse(await api<unknown>(`/regions/${id}`)),
  });

export const useRegionHistory = (id: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: [...KEY, id, "history"],
    enabled: !!id && enabled,
    queryFn: () => api<RegionHistory[]>(`/regions/${id}/history`),
  });

export function useCreateRegion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values: RegionFormValues) => api<Region>("/regions", { method: "POST", body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useUpdateRegion(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values: RegionFormValues) => api<Region>(`/regions/${id}`, { method: "PUT", body: values }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }), // list, detail and history
  });
}

export function useDeleteRegion() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/regions/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}