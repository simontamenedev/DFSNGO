"use client";
import clsx from "clsx";
import {
  ArrowRightLeft,
  BarChart3, Building2, FolderKanban, HandCoins, HeartHandshake, Landmark, LayoutDashboard, Lock, LogOut, MapPin,
  Palette, ScrollText, Send, Settings, Users, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLogout } from "@/hooks/useAuth";
import { navFor, ROLE_LABEL } from "@/lib/permissions";
import type { User } from "@/lib/schemas";

const ICONS: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard,
  "/programs": FolderKanban,
  "/regional-impact": BarChart3,
  "/donors": HeartHandshake,
  "/contributions": HandCoins,
  "/beneficiaries": Users,
  "/disbursements": Send,
  "/ledger": ScrollText,
  "/tenants": Building2,
  "/regions": MapPin,
  "/settings/branding": Palette,
  "/settings": Settings,
   "/allocations": ArrowRightLeft,
   "/branches": Landmark,
};

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/** Four-leaf brand mark; the last leaf takes the tenant's secondary colour. */
function Mark() {
  return (
    <svg viewBox="0 0 40 40" className="h-8 w-8" aria-hidden>
      <circle cx="12" cy="12" r="9" className="fill-white/90" />
      <circle cx="28" cy="12" r="9" className="fill-white/60" />
      <circle cx="12" cy="28" r="9" className="fill-white/60" />
      <circle cx="28" cy="28" r="9" className="fill-[var(--brand2)]" />
    </svg>
  );
}

/** Sidebar colours come from CSS variables set by BrandedShell: --side (background) and --brand2 (accent),
 *  so a tenant sees its own colours and platform staff see the Post Finance style navy and gold. */
export default function Sidebar({ me, helpHref }: { me: User; helpHref?: string }) {
  const pathname = usePathname();
  const logout = useLogout();
  const orgName = me.tenant?.name ?? "Platform administration";
  const items = navFor(me);
  const sections = [...new Set(items.map((n) => n.section))];
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <aside className="flex flex-col bg-[var(--side)] text-white">
      {/* Brand header: darker band with a divider, like the reference */}
      <header className="border-b border-white/10 bg-black/15 px-6 py-5">
        <div className="flex items-center gap-3">
          <Mark />
          <span className="text-[26px] font-bold leading-none tracking-tight">
            DFS <span className="font-light text-white/80">NGO</span>
          </span>
        </div>
      </header>

      {/* Organisation card (the NGO this workspace belongs to) */}
      <div className="px-4 pt-5">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
          {me.tenant?.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={me.tenant.logo_url} alt="" className="h-11 w-11 rounded-xl bg-white object-contain" />
          ) : (
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 text-[var(--brand2)]">
              <Building2 className="h-5 w-5" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold leading-tight">{orgName}</p>
            <p className="truncate text-xs text-white/60">{ROLE_LABEL[me.role]}{me.region_name ? ` · ${me.region_name}` : ""}</p>
          </div>
        </div>
      </div>

      {/* Navigation: grows with its content, no inner scrollbar */}
      <nav className="flex-1 space-y-7 px-4 py-7" aria-label="Main">
        {sections.map((section) => (
          <div key={section}>
            <p className="mb-3 px-4 text-[11px] font-bold uppercase tracking-[0.24em] text-white/50">{section}</p>
            <div className="flex flex-col gap-1">
              {items.filter((n) => n.section === section).map((n) => {
                const Icon = ICONS[n.href] ?? FolderKanban;
                const active = isActive(n.href);
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "relative flex items-center gap-4 rounded-xl px-5 py-3 text-[15px] font-medium transition-colors",
                      active
                        ? "bg-white/[0.12] text-white before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-[var(--brand2)]"
                        : "text-white/75 hover:bg-white/[0.07] hover:text-white",
                    )}
                  >
                    <Icon className={clsx("h-5 w-5 shrink-0", active && "text-[var(--brand2)]")} aria-hidden />
                    <span className="flex-1">{n.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Workspace note + help */}
      <div className="space-y-3 border-t border-white/10 px-6 py-4">
        {me.tenant && (
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-white/70" aria-hidden />
            <div>
              <p className="text-sm font-medium leading-tight text-white/90">Your NGO. Your workspace.</p>
              <p className="mt-1 text-[11px] text-white/50">Tenant scope · {me.tenant.name}</p>
            </div>
          </div>
        )}
        {helpHref && (
          <a href={helpHref} className="flex items-center justify-between text-sm text-white/75 hover:text-white">
            Help &amp; demo guide <span aria-hidden>↗</span>
          </a>
        )}
      </div>

      {/* Signed-in user */}
      <div className="flex items-center gap-3 border-t border-white/10 bg-black/10 px-5 py-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--brand2)] text-sm font-semibold text-[var(--side)]">
          {initials(me.full_name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold leading-tight">{me.full_name}</p>
          <p className="truncate text-xs text-white/60">{ROLE_LABEL[me.role]}</p>
        </div>
        <button onClick={logout} aria-label="Sign out" title="Sign out" className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white">
          <LogOut className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </aside>
  );
}