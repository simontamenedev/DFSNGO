"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import BrandedShell from "@/components/BrandedShell";
import { useMe } from "@/hooks/useAuth";
import { canAccess } from "../lib/permissions";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading } = useMe();
  const pathname = usePathname();
  const router = useRouter();
useEffect(() => {
  // if (me && !canAccess(me, pathname)) router.replace("/dashboard");
}, [me, pathname, router]);

  if (isLoading) return <p className="p-10 text-black/50">Loading…</p>;
  if (!me) return null; // api() already redirected to /login on 401
  return <BrandedShell me={me}>{children}</BrandedShell>;
}