function isLocalHostUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "0.0.0.0"
    );
  } catch {
    return false;
  }
}

function resolveApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "");
  // Never let a public HTTPS deployment (e.g. *.vercel.app) call http://localhost:4000,
  // which triggers Chrome's "Access other apps and services on this device" prompt.
  if (typeof window !== "undefined") {
    const onLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!onLocalhost) {
      if (configured && !isLocalHostUrl(configured)) return configured;
      return "";
    }
    if (configured) return configured;
    return "http://localhost:4000";
  }

  if (configured && !isLocalHostUrl(configured)) return configured;
  if (process.env.API_SERVICE_URL) {
    return process.env.API_SERVICE_URL.trim().replace(/\/$/, "");
  }
  return configured || "";
}

export const API_URL = resolveApiUrl();

export const MCP_URL = (() => {
  const configured = process.env.NEXT_PUBLIC_MCP_URL?.trim().replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const onLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (!onLocalhost) {
      if (configured && !isLocalHostUrl(configured)) return configured;
      return `${window.location.origin}/mcp`;
    }
  }
  if (configured) return configured;
  return API_URL ? `${API_URL}/mcp` : "/mcp";
})();

const TOKEN_KEY = "tg_bearer_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === "undefined") return;
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const base = resolveApiUrl();
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${base}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.error?.message || `Request failed (${res.status})`;
    const code = data?.error?.code || "ERROR";
    const err = new Error(message) as Error & { code: string; status: number; details?: any };
    err.code = code;
    err.status = res.status;
    err.details = data?.error?.details;
    throw err;
  }
  return data as T;
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}
