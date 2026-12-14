// Single source of truth for "who may open what". Used by the sidebar, AppLayout and RoleGate.
import type { Role } from "./schemas";

export type PermissionAction = "view" | "create" | "update" | "delete";
export type PermissionModule =
  | "users" | "tenants" | "regions" | "programs" | "donors" | "beneficiaries"
  | "contributions" | "allocations" | "disbursements" | "ledger" | "audit_logs";

type PermissionMap = Record<string, string[]>;
type Who = { role: Role; permissions?: PermissionMap } | null | undefined;

/** UI hint only; the API enforces the same rule. Platform admins can do everything. */
export function can(me: Who, module: PermissionModule, action: PermissionAction): boolean {
  if (!me) return false;
  if (me.role === "platform_admin") return true;
  return !!me.permissions?.[module]?.includes(action);
}

type Rule = { prefix: string; roles?: Role[]; need?: [PermissionModule, PermissionAction] };

export const ROUTE_RULES: Rule[] = [
  { prefix: "/dashboard" },                                   // any signed-in user
  { prefix: "/programs", need: ["programs", "view"] },
  { prefix: "/regional-impact", need: ["programs", "view"] },
  { prefix: "/donors", need: ["donors", "view"] },
  { prefix: "/contributions", need: ["contributions", "view"] },
  { prefix: "/beneficiaries", need: ["beneficiaries", "view"] },
  { prefix: "/ledger", need: ["ledger", "view"] },
  { prefix: "/regions", need: ["regions", "view"] },
  { prefix: "/regions/new", need: ["regions", "create"] },   // longest prefix wins
  { prefix: "/tenants", roles: ["platform_admin"] },          // API uses require_roles
  { prefix: "/settings/branding", roles: ["tenant_admin"] },  // API uses require_roles
  { prefix: "/settings" },
];

/** Default-deny: a protected route with no rule is not reachable until you add one above. */
export function canAccess(me: Who, pathname: string): boolean {
  if (!me) return false;
  const rule = ROUTE_RULES.filter((r) => pathname === r.prefix || pathname.startsWith(r.prefix + "/"))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0];
  if (!rule) return false;
  if (rule.roles && !rule.roles.includes(me.role)) return false;
  if (rule.need && !can(me, rule.need[0], rule.need[1])) return false;
  return true;
}

export const NAV = [
  { section: "Workspace", label: "Dashboard", href: "/dashboard" },
  { section: "Workspace", label: "Programs", href: "/programs" },
  { section: "Workspace", label: "Regional impact", href: "/regional-impact" },
  { section: "Funds", label: "Donors", href: "/donors" },
  { section: "Funds", label: "Contributions", href: "/contributions" },
  { section: "Funds", label: "Ledger", href: "/ledger" },
  { section: "Funds", label: "Beneficiaries", href: "/beneficiaries" },
  { section: "Platform", label: "Organizations", href: "/tenants" },
  { section: "Platform", label: "Regions", href: "/regions" },
  // NAV: replace the "Branding & theme" entry with
{ section: "Settings", label: "Settings", href: "/settings" },
];
export const navFor = (me: Who) => (me ? NAV.filter((n) => canAccess(me, n.href)) : []);

export const ROLE_LABEL: Record<Role, string> = {
  platform_admin: "Platform admin",
  tenant_admin: "Organization admin",
  fund_manager: "Fund manager",
  field_officer: "Field officer",
  auditor: "Auditor",
};