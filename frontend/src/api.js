const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.trim();
const isLocalHost =
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);

export const API_BASE = (
  configuredApiBase ||
  (isLocalHost ? "http://localhost:4000" : window.location.origin)
).replace(/\/+$/, "");

export async function api(path, options = {}, token) {
  const headers = { Accept: "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(`Unable to connect to the server. Please check the API: ${API_BASE}`);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || "Unable to complete the request.");
    error.status = response.status;
    throw error;
  }
  return payload;
}
