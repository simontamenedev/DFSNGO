import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type Perms = Record<string, string[]>;
export type RoleInfo = { role: string; label: string; description: string; assignable: boolean; permissions: Perms };

export const useRoles = () => useQuery({ queryKey: ["roles"], queryFn: () => api<RoleInfo[]>("/roles") });

export const usePermissionCatalog = () =>
  useQuery({ queryKey: ["permission-catalog"], queryFn: () => api<Perms>("/permissions/catalog"), staleTime: Infinity });

export const useChangePassword = () =>
  useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      api<void>("/auth/change-password", { method: "POST", body }),
  });

export const useResetPassword = () =>
  useMutation({
    mutationFn: ({ id, new_password }: { id: string; new_password: string | null }) =>
      api<{ temporary_password: string | null }>(`/users/${id}/reset-password`, { method: "POST", body: { new_password } }),
  });

export function useSavePermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: Perms }) =>
      api<{ permissions: Perms }>(`/users/${id}/permissions`, { method: "PUT", body: { permissions } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}

export function useResetPermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ permissions: Perms }>(`/users/${id}/permissions/reset`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
  });
}