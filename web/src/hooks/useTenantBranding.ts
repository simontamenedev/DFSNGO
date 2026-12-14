import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { tenantSchema } from "@/lib/schemas";
import { ME_KEY } from "./useAuth";

export type BrandingBody = {
  name?: string;
  welcome_message?: string | null;
  primary_color?: string;
  secondary_color?: string;
  remove_logo?: boolean;
};

export function useUpdateBranding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BrandingBody) => api("/tenants/me/branding", { method: "PATCH", body, schema: tenantSchema }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ME_KEY }), // shell re-themes immediately
  });
}

export function useUploadLogo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return api("/tenants/me/logo", { method: "POST", form, schema: tenantSchema });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ME_KEY }),
  });
}
