// Client for the local FastAPI/PostgreSQL service. It never talks to a cloud provider.
const BASE = import.meta.env["VITE_API_URL"] ?? "http://localhost:8001";
export type ApiUser = { name: string; email: string; role: string; centre: string; token: string };
async function request<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.detail ?? "The server could not complete that request.");
  }
  return response.json() as Promise<T>;
}
export const api = {
  login: (email: string, password: string) =>
    request<ApiUser>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  signup: (name: string, email: string, password: string) =>
    request<ApiUser>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    }),
  logout: (token: string) => request("/auth/logout", { method: "POST" }, token),
  put: (path: string, body: unknown, token?: string) =>
    request(path, { method: "PUT", body: JSON.stringify(body) }, token),
};
