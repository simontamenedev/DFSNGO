import type { CSSProperties } from "react";

/** Platform (no tenant) look: Post Finance style, deep navy chrome + gold actions. */
export const PLATFORM_THEME = {
  brand: "#1d2573",
  brand2: "#e3a823",
  accent: "#e3a823",
  onAccent: "#1d2573",
  page: "#eff0f6",
};
const TENANT_PAGE = "#f7f5ef";

function luminance(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function darken(hex: string, amount: number) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const out = [0, 2, 4].map((i) => Math.round(parseInt(m[1].slice(i, i + 2), 16) * (1 - amount)).toString(16).padStart(2, "0"));
  return `#${out.join("")}`;
}
/** Sidebar background: the tenant's primary colour, darkened until white text is readable on it. */
export function sidebarColor(primary: string) {
  let c = primary;
  for (let i = 0; i < 6 && luminance(c) > 0.18; i++) c = darken(c, 0.2);
  return c;
}

/** Readable text colour for a given background. */
export const readableOn = (bg: string) => (luminance(bg) > 0.4 ? "#111827" : "#ffffff");

type TenantColors = { primary_color: string; secondary_color: string } | null | undefined;

/** CSS variables for the app shell. Tenant users get their NGO colours; everyone else the platform theme. */
export function themeFor(tenant: TenantColors): CSSProperties {
  if (!tenant) {
    return {
      "--brand": PLATFORM_THEME.brand, "--brand2": PLATFORM_THEME.brand2, "--side": PLATFORM_THEME.brand,
      "--accent": PLATFORM_THEME.accent, "--on-accent": PLATFORM_THEME.onAccent,
      "--page": PLATFORM_THEME.page,
    } as CSSProperties;
  }
  return {
    "--brand": tenant.primary_color, "--brand2": tenant.secondary_color, "--side": sidebarColor(tenant.primary_color),
    "--accent": tenant.primary_color, "--on-accent": readableOn(tenant.primary_color),
    "--page": TENANT_PAGE,
  } as CSSProperties;
}