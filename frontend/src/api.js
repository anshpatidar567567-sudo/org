const configuredApiBase = import.meta.env.VITE_API_BASE_URL;
export const API_BASE = (configuredApiBase || "http://localhost:4000").replace(/\/+$/, "");

export async function api(path, options = {}, token) {
  const headers = { Accept: "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(`Backend se connection nahi ho raha. API check karein: ${API_BASE}`);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || "Request complete nahi ho saki.");
    error.status = response.status;
    throw error;
  }
  return payload;
}
