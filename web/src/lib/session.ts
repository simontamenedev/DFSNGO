// Token lives in a cookie so middleware (server side) can route by role before the page renders.
// For production, prefer an httpOnly cookie set by a Next route handler (see README).
import { COOKIE_NAME } from "./constants";

export function setToken(token: string, maxAgeSeconds: number) {
  document.cookie = `${COOKIE_NAME}=${token}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
}

export function getToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE_NAME}=`));
  return match ? match.split("=")[1] : null;
}

export function clearToken() {
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}
