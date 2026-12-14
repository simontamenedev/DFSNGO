// proxy.ts  (Next 16; in Next 15 and earlier name the file middleware.ts and export `middleware`)
import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME } from "./app/lib/constants";

/** Reads (does not verify) the JWT payload. Fine for routing UX; the API verifies every request. */
function readToken(token?: string): { exp: number } | null {
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.exp * 1000 > Date.now() ? payload : null;
  } catch {
    return null;
  }
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = readToken(req.cookies.get(COOKIE_NAME)?.value);
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url));

  if (pathname === "/login") return session ? go("/dashboard") : NextResponse.next();

  if (!session) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (pathname === "/") return go("/dashboard");
  // Permission checks need the user's permissions, which are not in the token:
  // AppLayout enforces them in the browser and the API enforces them on every request.
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/|favicon.ico|.*\\..*).*)"] };