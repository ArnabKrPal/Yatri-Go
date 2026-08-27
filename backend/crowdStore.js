// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — In-Memory Crowd Report Store  (Phase 4 logic + Phase 5 persistence)
//
//  Aggregation rule (documented — placeholder for Phase 6 ML model):
//    • Reports older than REPORT_WINDOW_MS are discarded from in-memory window.
//    • Numeric score: LOW=1, MEDIUM=2, HIGH=3
//    • Per-bus aggregate score = mean of recent scores.
//    • score < 1.5 → LOW  |  score < 2.5 → MEDIUM  |  score ≥ 2.5 → HIGH
//
//  Persistence (Phase 5):
//    • Each report is also written to PostgreSQL for historical analysis.
//    • In-memory store remains the source of truth for real-time aggregation.
// ─────────────────────────────────────────────────────────────────────────────

const { v4: uuidv4 } = require("uuid");
const { getClient, dbConnected } = require("./db");

// ── Configuration ────────────────────────────────────────────────────────
const REPORT_WINDOW_MS = 10 * 60 * 1000;
const SCORE_MAP = { LOW: 1, MEDIUM: 2, HIGH: 3 };
const LABEL_MAP = { LOW: "🟢 Low", MEDIUM: "🟡 Medium", HIGH: "🔴 High" };

// ── In-memory store ───────────────────────────────────────────────────────
// DEMO DATA source — persisted to DB in Phase 5+ when available
let reports = [];

// ── Helpers ───────────────────────────────────────────────────────────────
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function levelFromScore(score) {
  if (score < 1.5) return "LOW";
  if (score < 2.5) return "MEDIUM";
  return "HIGH";
}

function pruneOld() {
  const cutoff = Date.now() - REPORT_WINDOW_MS;
  reports = reports.filter((r) => r.timestamp >= cutoff);
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Add a crowd report.
 * Writes to in-memory store immediately.
 * Persists to PostgreSQL asynchronously (fire-and-forget) if DB is connected.
 */
async function addReport(
  { userId, routeId, crowd_level, lat, lng, speedKmph },
  busPositions
) {
  pruneOld();

  // Proximity match: find the nearest bus on this route
  const routeBuses = busPositions.filter(
    (b) => b.routeId === routeId.toUpperCase()
  );
  let assignedBusId = null;
  if (routeBuses.length > 0) {
    let minDist = Infinity;
    for (const bus of routeBuses) {
      const d = haversineKm(lat, lng, bus.lat, bus.lng);
      if (d < minDist) { minDist = d; assignedBusId = bus.busId; }
    }
  }

  const report = {
    id: uuidv4(),
    userId: userId ?? `anon-${Date.now()}`,
    routeId: routeId.toUpperCase(),
    busId: assignedBusId,
    crowd_level,
    lat,
    lng,
    speedKmph: speedKmph ?? null,
    timestamp: Date.now(),
  };

  // 1. Write to in-memory (immediate aggregation)
  reports.push(report);

  // 2. Persist to DB asynchronously (Phase 5)
  if (dbConnected()) {
    const prisma = getClient();
    prisma.crowdReport
      .create({
        data: {
          id:         report.id,
          userId:     report.userId,
          busId:      assignedBusId,
          routeId:    routeId.toUpperCase(),
          crowdLevel: crowd_level,
          lat,
          lng,
          speedKmph:  speedKmph ?? null,
        },
      })
      .catch((e) =>
        console.warn("[crowdStore] DB write failed (non-fatal):", e.message)
      );
  }

  return { busId: assignedBusId, report };
}

function getAggregateCrowdForBus(busId) {
  pruneOld();
  const busReports = reports.filter((r) => r.busId === busId);
  if (!busReports.length) {
    return { crowd_level: "LOW", crowd_label: LABEL_MAP.LOW, report_count: 0, last_report: null };
  }
  const avg =
    busReports.reduce((sum, r) => sum + (SCORE_MAP[r.crowd_level] ?? 1), 0) /
    busReports.length;
  const level = levelFromScore(avg);
  return {
    crowd_level: level,
    crowd_label: LABEL_MAP[level],
    report_count: busReports.length,
    last_report: new Date(busReports[busReports.length - 1].timestamp).toISOString(),
    avg_score: +avg.toFixed(2),
  };
}

function getAggregateCrowdForRoute(routeId) {
  pruneOld();
  const routeReports = reports.filter(
    (r) => r.routeId === routeId.toUpperCase()
  );
  if (!routeReports.length) {
    return { crowd_level: "LOW", crowd_label: LABEL_MAP.LOW, report_count: 0 };
  }
  const avg =
    routeReports.reduce((sum, r) => sum + (SCORE_MAP[r.crowd_level] ?? 1), 0) /
    routeReports.length;
  const level = levelFromScore(avg);
  return {
    crowd_level: level,
    crowd_label: LABEL_MAP[level],
    report_count: routeReports.length,
    last_report: new Date(routeReports[routeReports.length - 1].timestamp).toISOString(),
  };
}

function getAllStats() {
  pruneOld();
  const byBus = {};
  for (const r of reports) {
    if (!byBus[r.busId]) byBus[r.busId] = [];
    byBus[r.busId].push(r);
  }
  const stats = Object.entries(byBus).map(([busId, reps]) => {
    const avg =
      reps.reduce((s, r) => s + (SCORE_MAP[r.crowd_level] ?? 1), 0) / reps.length;
    const level = levelFromScore(avg);
    return {
      busId,
      crowd_level: level,
      crowd_label: LABEL_MAP[level],
      report_count: reps.length,
      routeId: reps[0].routeId,
    };
  });
  return {
    total_reports: reports.length,
    window_minutes: REPORT_WINDOW_MS / 60000,
    buses: stats,
  };
}

function clearAll() {
  const count = reports.length;
  reports = [];
  return count;
}

function getRecentReports(limit = 20) {
  pruneOld();
  return reports.slice(-limit).reverse();
}

/**
 * Load recent reports from DB into in-memory store (on server startup).
 * Fills the rolling window with historical data so crowd levels are not
 * all reset to LOW after a restart.
 */
async function hydrateFromDB() {
  if (!dbConnected()) return 0;
  try {
    const prisma = getClient();
    const cutoff = new Date(Date.now() - REPORT_WINDOW_MS);
    const dbReports = await prisma.crowdReport.findMany({
      where: { createdAt: { gte: cutoff } },
      orderBy: { createdAt: "asc" },
    });
    reports = dbReports.map((r) => ({
      id: r.id,
      userId: r.userId,
      routeId: r.routeId,
      busId: r.busId,
      crowd_level: r.crowdLevel,
      lat: r.lat,
      lng: r.lng,
      speedKmph: r.speedKmph,
      timestamp: r.createdAt.getTime(),
    }));
    console.log(`[crowdStore] Hydrated ${reports.length} recent reports from DB`);
    return reports.length;
  } catch (e) {
    console.warn("[crowdStore] DB hydration failed (non-fatal):", e.message);
    return 0;
  }
}

module.exports = {
  addReport,
  getAggregateCrowdForBus,
  getAggregateCrowdForRoute,
  getAllStats,
  clearAll,
  getRecentReports,
  hydrateFromDB,
};
