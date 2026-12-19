const DEFAULT_TTL_MS = 2 * 60 * 1000;
const cache = new Map();

export function getCachedEventData(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedEventData(key, value, ttlMs = DEFAULT_TTL_MS) {
  cache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export function invalidateEventCache() {
  cache.clear();
}
