// cache.js — Redis cache with a safe local fallback
// -----------------------------------------------------------------------------
// WHY a cache at all (the cache-aside pattern):
//   The product list barely changes but gets read constantly. Hitting PostgreSQL
//   every single time is wasteful. So: read the cache first; on a miss, read the
//   DB and store the result in the cache for next time. This is "cache-aside".
//   Interview line: "Cache-aside — read cache first, fall back to DB, then backfill."
//
// WHY a fallback:
//   You don't have Azure Redis running on your Mac yet. If REDIS_URL isn't set,
//   we use a tiny in-memory Map so the app still runs. Same code, no crash.
// -----------------------------------------------------------------------------
const { createClient } = require('redis');
const { getConfig } = require('./config');

let client = null;       // real Redis client (when REDIS_URL is set)
const memory = new Map();  // fallback store: key -> { value, expires }

async function init() {
  const { REDIS_URL } = await getConfig();
  if (!REDIS_URL) {
    console.log('[cache] no REDIS_URL — using in-memory fallback');
    return;
  }
  client = createClient({ url: REDIS_URL });
  client.on('error', (e) => console.error('[cache] redis error', e.message));
  await client.connect();
  console.log('[cache] connected to Redis');
}

async function get(key) {
  if (client) {
    const v = await client.get(key);
    return v ? JSON.parse(v) : null;
  }
  const entry = memory.get(key);
  if (!entry) return null;
  if (entry.expires && entry.expires < Date.now()) {
    memory.delete(key);
    return null;
  }
  return entry.value;
}

async function set(key, value, ttlSeconds = 60) {
  if (client) {
    await client.set(key, JSON.stringify(value), { EX: ttlSeconds });
    return;
  }
  memory.set(key, { value, expires: Date.now() + ttlSeconds * 1000 });
}

async function del(key) {
  if (client) {
    await client.del(key);
    return;
  }
  memory.delete(key);
}

module.exports = { init, get, set, del };
