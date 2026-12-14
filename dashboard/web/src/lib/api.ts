export class ApiError extends Error {
  status: number;
  code: string;
  body: Record<string, unknown>;

  constructor(status: number, code: string, message: string, body: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "offline", "The dashboard server is not reachable. Start it with python dashboard/app.py.", {});
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 401 && typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
    const back = window.location.pathname + window.location.search;
    window.location.replace(new URL(`/login/?next=${encodeURIComponent(back)}`, window.location.origin).href);
  }
  if (!res.ok) {
    throw new ApiError(
      res.status,
      String(data.error ?? "error"),
      String(data.message ?? `Request failed with ${res.status}`),
      data,
    );
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body: unknown = {}) => request<T>("POST", path, body),
  put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
};

export function beacon(path: string, body: unknown) {
  const payload = JSON.stringify(body);
  fetch(path, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: payload }).catch(
    () => navigator.sendBeacon?.(path, new Blob([payload], { type: "application/json" })),
  );
}
