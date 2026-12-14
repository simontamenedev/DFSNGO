import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { clearToken, setToken } from "@/lib/session";
import { LoginInput, tokenSchema, userSchema } from "@/lib/schemas";

export const ME_KEY = ["me"];

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: () => api("/auth/me", { schema: userSchema }) as Promise<import("@/lib/schemas").User>,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      api<import("zod").infer<typeof tokenSchema>>("/auth/login", { method: "POST", body: input, schema: tokenSchema }),
    onSuccess: (data) => {
      setToken(data.access_token, data.expires_in);
      qc.setQueryData(ME_KEY, data.user);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(next && next.startsWith("/") ? next : "/dashboard");
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  const router = useRouter();
  return () => {
    clearToken();
    qc.clear();
    router.replace("/login");
  };
}
