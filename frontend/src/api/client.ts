/** Small fetch wrapper for the FastAPI backend. */
export const API_URL: string = (import.meta.env.VITE_API_URL as string | undefined) ?? "http://localhost:8000";

const TOKEN_KEY = "hop_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, detail: unknown) {
    super(typeof detail === "string" ? detail : `Request failed (${status})`);
    this.status = status;
    this.detail = detail;
  }
  /** A message that is safe to show to a person. */
  get text(): string {
    if (typeof this.detail === "string") return this.detail;
    if (this.detail && typeof this.detail === "object" && "message" in this.detail) {
      return String((this.detail as { message: unknown }).message);
    }
    if (Array.isArray(this.detail) && this.detail[0]?.msg) return String(this.detail[0].msg).replace(/^Value error, /, "");
    return "Something went wrong. Please try again.";
  }
}

interface Options { method?: string; body?: unknown; form?: FormData }

async function send(path: string, opts: Options = {}): Promise<Response> {
  const headers = new Headers();
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method: opts.method ?? "GET", headers, body });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your internet connection.");
  }
  if (!res.ok) {
    let detail: unknown = `Request failed (${res.status})`;
    try { detail = (await res.json()).detail; } catch { /* not JSON */ }
    throw new ApiError(res.status, detail);
  }
  return res;
}

export async function api<T = void>(path: string, opts: Options = {}): Promise<T> {
  const res = await send(path, opts);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Download a file (e.g. the CSV report) with the sign-in token attached. */
export async function apiBlob(path: string): Promise<Blob> {
  return (await send(path)).blob();
}

/** Turn a backend path like /uploads/x.jpg into a full URL. */
export function assetUrl(path: string | null): string | null {
  return path ? `${API_URL}${path}` : null;
}
