// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Redis Cache Client  (Phase 5)
//
//  Purpose: Cache live bus positions with a TTL so they auto-expire if the
//  simulator stops feeding them (bus goes offline / server restarts).
//
//  Graceful fallback: if REDIS_URL is not set or Redis is unreachable,
//  isConnected = false and all callers silently skip caching.
//
//  Key schema:
//    bus:live:{busId}   → JSON of BusLive  TTL: BUS_TTL_SEC
//    crowd:bus:{busId}  → JSON of crowd agg TTL: CROWD_TTL_SEC
// ─────────────────────────────────────────────────────────────────────────────

let redis = null;
let isConnected = false;

const BUS_TTL_SEC   = 30;  // Live position expires after 30s of no update
const CROWD_TTL_SEC = 60;  // Crowd aggregate cached for 60s

async function connectRedis() {
  if (!process.env.REDIS_URL) {
    console.log("[Redis] REDIS_URL not set — skipping cache");
    return false;
  }
  try {
    const IORedis = require("ioredis");
    // retryStrategy: () => null disables auto-reconnect so we don't spam the log
    redis = new IORedis(process.env.REDIS_URL, {
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
      lazyConnect: true,
      retryStrategy: () => null,
    });
    // Suppress unhandled error events after initial failure
    redis.on("error", () => {});
    await redis.connect();
    await redis.ping();
    isConnected = true;
    console.log("[Redis] ✅ Redis connected");
    return true;
  } catch (err) {
    console.warn(`[Redis] ⚠️  Connection failed (${err.message}) — skipping cache`);
    if (redis) { redis.disconnect(); redis = null; }
    isConnected = false;
    return false;
  }
}

function cacheConnected() {
  return isConnected;
}

// ── Live Bus Position Cache ───────────────────────────────────────────────

/**
 * Write a bus position to Redis with TTL.
 */
async function setLiveBus(busId, data) {
  if (!redis) return;
  try {
    await redis.setex(`bus:live:${busId}`, BUS_TTL_SEC, JSON.stringify(data));
  } catch { /* silently degrade */ }
}

/**
 * Read a single bus position from Redis.
 */
async function getLiveBus(busId) {
  if (!redis) return null;
  try {
    const raw = await redis.get(`bus:live:${busId}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

/**
 * Read ALL live bus positions from Redis.
 * Returns null if Redis is not available (caller should fall back to in-memory).
 */
async function getAllLiveBuses() {
  if (!redis) return null;
  try {
    const keys = await redis.keys("bus:live:*");
    if (!keys.length) return [];
    const values = await redis.mget(...keys);
    return values.filter(Boolean).map((v) => JSON.parse(v));
  } catch { return null; }
}

/**
 * Delete all live bus positions (used on server restart / clear-reports).
 */
async function clearAllLiveBuses() {
  if (!redis) return 0;
  try {
    const keys = await redis.keys("bus:live:*");
    if (!keys.length) return 0;
    await redis.del(...keys);
    return keys.length;
  } catch { return 0; }
}

// ── Crowd Aggregate Cache ─────────────────────────────────────────────────

async function setCrowdCache(busId, data) {
  if (!redis) return;
  try {
    await redis.setex(`crowd:bus:${busId}`, CROWD_TTL_SEC, JSON.stringify(data));
  } catch { /* silently degrade */ }
}

async function getCrowdCache(busId) {
  if (!redis) return null;
  try {
    const raw = await redis.get(`crowd:bus:${busId}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

async function disconnectRedis() {
  if (redis) {
    await redis.quit();
    isConnected = false;
  }
}

module.exports = {
  connectRedis,
  cacheConnected,
  setLiveBus,
  getLiveBus,
  getAllLiveBuses,
  clearAllLiveBuses,
  setCrowdCache,
  getCrowdCache,
  disconnectRedis,
};
