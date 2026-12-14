import { z } from "zod";
import { API_URL } from "./constants";
import { clearToken, getToken } from "./session";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  form?: FormData;
  query?: Record<string, string | undefined | null>;
  schema?: z.ZodTypeAny;
};

function messageFrom(data: unknown, fallback: string): string {
  const detail = (data as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) return detail.map((d) => d?.msg).filter(Boolean).join(", ") || fallback;
  return fallback;
}

/** Single entry point for every backend call: adds the JWT, validates the response with zod. */
export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const { method = "GET", body, form, query, schema } = opts;

  const url = new URL(API_URL + path);
  Object.entries(query ?? {}).forEach(([k, v]) => v && url.searchParams.set(k, v));

  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(url, {
    method,
    headers,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });

  if (res.status === 401 && !path.startsWith("/auth/login")) {
    clearToken();
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError(401, "Your session has ended. Please sign in again.");
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, messageFrom(data, `Request failed (${res.status})`));

  if (!schema) return data as T;

  // Report exactly which field broke the contract instead of an opaque ZodError.
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error(`[api] ${method} ${path} response failed validation`, parsed.error.issues, "\nBody:", data);
    const first = parsed.error.issues[0];
    throw new ApiError(
      500,
      `Unexpected response from ${path}: ${first.path.join(".") || "(root)"} – ${first.message}`,
    );
  }
  return parsed.data as T;
}