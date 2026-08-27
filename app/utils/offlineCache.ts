// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Offline Cache Utility  (Phase 7)
//
//  Wraps AsyncStorage with typed helpers so every screen can:
//    1. Show cached data immediately (instant perceived load)
//    2. Fetch fresh data in the background
//    3. Show a staleness badge if network is unavailable
//
//  Key schema:
//    @yatri_go/routes             → CachedEntry<Route[]>
//    @yatri_go/search:{src}:{dst} → CachedEntry<SearchResult[]>
//    @yatri_go/live_buses         → CachedEntry<BusLive[]>
//    @yatri_go/stops              → CachedEntry<Stop[]>
//
//  DEMO DATA note: cache TTL values are tuned for demo use.
//  Production values: routes=1h, search=5m, live=15s, stops=24h.
// ─────────────────────────────────────────────────────────────────────────────

import AsyncStorage from "@react-native-async-storage/async-storage";

// ── TTLs (milliseconds) ────────────────────────────────────────────────────
const TTL = {
  routes:  5  * 60 * 1000, // 5 minutes
  search:  3  * 60 * 1000, // 3 minutes
  live:    30 * 1000,      // 30 seconds
  stops:   60 * 60 * 1000, // 1 hour
} as const;

const PREFIX = "@yatri_go/";

interface CachedEntry<T> {
  data: T;
  cachedAt: number; // unix ms
}

// ── Core helpers ───────────────────────────────────────────────────────────

async function set<T>(key: string, data: T): Promise<void> {
  try {
    const entry: CachedEntry<T> = { data, cachedAt: Date.now() };
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(entry));
  } catch {
    /* silently degrade — cache is best-effort */
  }
}

async function get<T>(key: string, ttlMs: number): Promise<{ data: T; stale: boolean } | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const entry: CachedEntry<T> = JSON.parse(raw);
    const age = Date.now() - entry.cachedAt;
    return { data: entry.data, stale: age > ttlMs };
  } catch {
    return null;
  }
}

async function remove(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(PREFIX + key);
  } catch { /* ignore */ }
}

// ── Public API ─────────────────────────────────────────────────────────────

export async function cacheRoutes(routes: unknown[]): Promise<void> {
  await set("routes", routes);
}

export async function getCachedRoutes() {
  return get<unknown[]>("routes", TTL.routes);
}

export async function cacheSearch(source: string, dest: string, results: unknown[]): Promise<void> {
  await set(`search:${source.toLowerCase()}:${dest.toLowerCase()}`, results);
}

export async function getCachedSearch(source: string, dest: string) {
  return get<unknown[]>(`search:${source.toLowerCase()}:${dest.toLowerCase()}`, TTL.search);
}

export async function cacheLiveBuses(buses: unknown[]): Promise<void> {
  await set("live_buses", buses);
}

export async function getCachedLiveBuses() {
  return get<unknown[]>("live_buses", TTL.live);
}

export async function cacheStops(stops: unknown[]): Promise<void> {
  await set("stops", stops);
}

export async function getCachedStops() {
  return get<unknown[]>("stops", TTL.stops);
}

export async function clearAllCache(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const yatriKeys = keys.filter((k) => k.startsWith(PREFIX));
    if (yatriKeys.length) await AsyncStorage.multiRemove(yatriKeys);
  } catch { /* ignore */ }
}

/**
 * Returns a human-readable staleness label.
 */
export function staleLabel(cachedAt?: number): string {
  if (!cachedAt) return "Cached";
  const ageMs = Date.now() - cachedAt;
  if (ageMs < 60_000) return "Cached · just now";
  if (ageMs < 3_600_000) return `Cached · ${Math.round(ageMs / 60_000)}m ago`;
  return `Cached · ${Math.round(ageMs / 3_600_000)}h ago`;
}
