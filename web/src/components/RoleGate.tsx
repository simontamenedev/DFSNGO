"use client";
import { useMe } from "@/hooks/useAuth";
import type { Role } from "@/lib/schemas";

/** Hide UI the user can't use. (The API enforces the same rule; this is only UX.) */
export function RoleGate({ roles, children, fallback = null }: { roles: Role[]; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { data: me } = useMe();
  return me && roles.includes(me.role) ? <>{children}</> : <>{fallback}</>;
}
