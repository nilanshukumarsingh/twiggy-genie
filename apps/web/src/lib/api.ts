export const API_URL =
  process.env.NEXT_PUBLIC_API_URL !== undefined
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "")
    : process.env.API_SERVICE_URL
      ? process.env.API_SERVICE_URL.replace(/\/$/, "")
      : "";

export const MCP_URL =
  process.env.NEXT_PUBLIC_MCP_URL?.replace(/\/$/, "") ||
  (API_URL ? `${API_URL}/mcp` : typeof window !== "undefined" ? `${window.location.origin}/mcp` : "/mcp");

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
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_URL}${path}`, {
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
