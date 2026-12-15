/**
 * Lightweight bounded in-memory TTL cache for public read-mostly payloads.
 * Note: For multi-instance deployments, keep TTLs short (e.g., 60s) so instances
 * stay eventually consistent even without Redis.
 */
const store = new Map();

const get = (key) => {
  const entry = store.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return null;
  }
  return entry.value;
};

const set = (key, value, ttlMs = 60000) => {
  if (ttlMs <= 0) return;
  if (store.size > 500) {
    const firstKey = store.keys().next().value;
    if (firstKey) store.delete(firstKey);
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
};

const del = (key) => {
  store.delete(key);
};

const delByPrefix = (prefix) => {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
};

const clear = () => {
  store.clear();
};

const cachedFetch = async (key, ttlMs, loaderFn) => {
  if (process.env.NODE_ENV === 'test') {
    return loaderFn();
  }
  const hit = get(key);
  if (hit !== null) return hit;
  const fresh = await loaderFn();
  set(key, fresh, ttlMs);
  return fresh;
};

module.exports = {
  get,
  set,
  del,
  delByPrefix,
  clear,
  cachedFetch,
};
