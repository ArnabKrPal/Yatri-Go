// ─────────────────────────────────────────────
//  YatriGo Backend — server.js
//  Phase 1: Health check + core server setup
//  Phase 2: Routes + search (Kolkata seed data)
//  Phase 3: Socket.IO live bus simulator + map-data endpoint
//  Phase 4: Crowd reporting with aggregation + live push
//  Phase 5: PostgreSQL (Prisma) + Redis persistence
// ─────────────────────────────────────────────

require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

// ── Data layer ─────────────────────────────────
const { ROUTES, STOPS, searchRoutes } = require("./data/kolkata");
const { startSimulator, getCurrentPositions, updateBusCrowd } = require("./simulator");
const crowdStore = require("./crowdStore");
const { connectDB, getClient, dbConnected } = require("./db");
const cache = require("./cache");
const { predictETA, predictCrowd, rankRoutes, generateJourneySummary } = require("./aiEngine");

const app = express();
const server = http.createServer(app);

// ── Socket.IO ──────────────────────────────────
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] },
});

// ── Middleware ─────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Helpers ────────────────────────────────────
function enrichBusWithCrowd(bus) {
  return { ...bus, ...crowdStore.getAggregateCrowdForBus(bus.busId) };
}

function broadcastLiveUpdate() {
  const buses = getCurrentPositions().map(enrichBusWithCrowd);
  io.emit("live:update", { buses, timestamp: new Date().toISOString() });
  return buses;
}

// ════════════════════════════════════════════════
//  ROUTE HELPERS — DB-aware getters with in-memory fallback
// ════════════════════════════════════════════════

async function getRouteList(city = "kolkata") {
  const positions = getCurrentPositions();
  const busCountByRoute = {};
  for (const b of positions) busCountByRoute[b.routeId] = (busCountByRoute[b.routeId] ?? 0) + 1;

  // ── Try DB first ───────────────────────────────
  if (dbConnected()) {
    try {
      const prisma = getClient();
      const dbRoutes = await prisma.route.findMany({
        where: { cityId: city },
        include: { stops: { orderBy: { sequence: "asc" } } },
        orderBy: { routeNumber: "asc" },
      });
      return dbRoutes.map((r) => {
        const crowd = crowdStore.getAggregateCrowdForRoute(r.id);
        return {
          id: r.id,
          route_number: r.routeNumber,
          name: r.name,
          direction: r.direction,
          color: r.color,
          stop_count: r.stops.length,
          terminal_start: r.stops[0]?.name ?? "",
          terminal_end: r.stops[r.stops.length - 1]?.name ?? "",
          active_buses: busCountByRoute[r.id] ?? 0,
          polyline: r.stops.map(({ lat, lng }) => ({ lat, lng })),
          crowd_level: crowd.crowd_level,
          crowd_label: crowd.crowd_label,
          crowd_report_count: crowd.report_count,
          source: "db",
        };
      });
    } catch (e) {
      console.warn("[API] DB route list failed, falling back:", e.message);
    }
  }

  // ── In-memory fallback ─────────────────────────
  return ROUTES.map(({ id, route_number, name, direction, color, stops }) => {
    const crowd = crowdStore.getAggregateCrowdForRoute(id);
    return {
      id,
      route_number,
      name,
      direction,
      color,
      stop_count: stops.length,
      terminal_start: stops[0]?.name,
      terminal_end: stops[stops.length - 1]?.name,
      active_buses: busCountByRoute[id] ?? 0,
      polyline: stops.map(({ lat, lng }) => ({ lat, lng })),
      crowd_level: crowd.crowd_level,
      crowd_label: crowd.crowd_label,
      crowd_report_count: crowd.report_count,
      source: "memory",
    };
  });
}

async function getRouteById(routeId) {
  const id = routeId.toUpperCase();

  if (dbConnected()) {
    try {
      const prisma = getClient();
      const r = await prisma.route.findUnique({
        where: { id },
        include: {
          stops: { orderBy: { sequence: "asc" } },
          buses: true,
        },
      });
      if (r) {
        const buses = getCurrentPositions().filter((b) => b.routeId === id);
        const routeCrowd = crowdStore.getAggregateCrowdForRoute(id);
        return {
          id: r.id,
          route_number: r.routeNumber,
          name: r.name,
          direction: r.direction,
          color: r.color,
          city_id: r.cityId,
          stops: r.stops.map(({ id: sid, stopKey, sequence, name, lat, lng }) => ({
            id: sid, stop_id: stopKey, sequence, name, lat, lng,
          })),
          buses: r.buses.map((b) => ({
            id: b.id,
            reg: b.registration,
            capacity: b.capacity,
            ...crowdStore.getAggregateCrowdForBus(b.id),
          })),
          polyline: r.stops.map(({ lat, lng }) => ({ lat, lng })),
          crowd_level: routeCrowd.crowd_level,
          crowd_label: routeCrowd.crowd_label,
          crowd_report_count: routeCrowd.report_count,
          next_bus_eta_minutes: buses.length > 0 ? buses[0].etaNextStopMin : 5,
          source: "db",
        };
      }
    } catch (e) {
      console.warn("[API] DB route detail failed, falling back:", e.message);
    }
  }

  // In-memory fallback
  const route = ROUTES.find((r) => r.id === id);
  if (!route) return null;
  const buses = getCurrentPositions().filter((b) => b.routeId === id);
  const routeCrowd = crowdStore.getAggregateCrowdForRoute(id);
  return {
    id: route.id,
    route_number: route.route_number,
    name: route.name,
    direction: route.direction,
    color: route.color,
    city_id: route.city_id,
    stops: route.stops.map(({ id: sid, stop_id, sequence, name, lat, lng }) => ({
      id: sid, stop_id, sequence, name, lat, lng,
    })),
    buses: route.buses.map((b) => ({
      ...b,
      ...crowdStore.getAggregateCrowdForBus(b.id),
    })),
    polyline: route.stops.map(({ lat, lng }) => ({ lat, lng })),
    crowd_level: routeCrowd.crowd_level,
    crowd_label: routeCrowd.crowd_label,
    crowd_report_count: routeCrowd.report_count,
    next_bus_eta_minutes: buses.length > 0 ? buses[0].etaNextStopMin : 5,
    source: "memory",
  };
}

// ════════════════════════════════════════════════
//  API ENDPOINTS
// ════════════════════════════════════════════════

app.get("/api/health", async (req, res) => {
  const stats = crowdStore.getAllStats();
  res.json({
    status: "ok",
    service: "YatriGo Backend",
    version: "1.0.0-phase5",
    timestamp: new Date().toISOString(),
    live_buses: getCurrentPositions().length,
    active_crowd_reports: stats.total_reports,
    persistence: {
      postgres: dbConnected() ? "connected" : "fallback (in-memory)",
      redis: cache.cacheConnected() ? "connected" : "disabled",
    },
  });
});

app.get("/api/cities", async (req, res) => {
  if (dbConnected()) {
    try {
      const cities = await getClient().city.findMany({ orderBy: { active: "desc" } });
      return res.json({ cities: cities.map((c) => ({ ...c, source: "db" })) });
    } catch { /* fallback */ }
  }
  // DEMO DATA fallback
  res.json({
    cities: [
      { id: "kolkata", name: "Kolkata", state: "West Bengal", timezone: "Asia/Kolkata", active: true, source: "memory" },
      { id: "mumbai",  name: "Mumbai",  state: "Maharashtra", timezone: "Asia/Kolkata", active: false, source: "memory" },
      { id: "delhi",   name: "Delhi",   state: "Delhi",       timezone: "Asia/Kolkata", active: false, source: "memory" },
    ],
  });
});

app.get("/api/routes", async (req, res) => {
  const city = (req.query.city || "kolkata").toLowerCase();
  if (city !== "kolkata") {
    return res.json({ routes: [], message: "City not yet active. Coming soon!" });
  }
  const routes = await getRouteList(city);
  res.json({ city, routes });
});

app.get("/api/routes/:id", async (req, res) => {
  const route = await getRouteById(req.params.id);
  if (!route) return res.status(404).json({ error: "Route not found" });
  res.json({ route });
});

app.get("/api/search", async (req, res) => {
  const { source, destination } = req.query;
  if (!source || !destination)
    return res.status(400).json({ error: "Missing required query params: source, destination" });
  if (source.trim().toLowerCase() === destination.trim().toLowerCase())
    return res.status(400).json({ error: "Source and destination must be different" });

  const results = searchRoutes(source, destination).map((r) => ({
    ...r,
    ...crowdStore.getAggregateCrowdForRoute(r.route_id),
  }));
  res.json({ source, destination, found: results.length, routes: results });
});

app.get("/api/stops", async (req, res) => {
  const city = (req.query.city || "kolkata").toLowerCase();
  if (dbConnected()) {
    try {
      // Deduplicate by stopKey (same physical stop appears in multiple routes)
      const stops = await getClient().stop.findMany({
        where: { route: { cityId: city } },
        distinct: ["stopKey"],
        select: { stopKey: true, name: true, lat: true, lng: true },
      });
      return res.json({ city, stops: stops.map((s) => ({ id: s.stopKey, name: s.name, lat: s.lat, lng: s.lng })), source: "db" });
    } catch { /* fallback */ }
  }
  res.json({
    city,
    stops: Object.values(STOPS).map(({ id, name, lat, lng }) => ({ id, name, lat, lng })),
    source: "memory",
  });
});

app.get("/api/live-estimates", (req, res) => {
  const { routeId } = req.query;
  let buses = getCurrentPositions().map(enrichBusWithCrowd);
  if (routeId) buses = buses.filter((b) => b.routeId === routeId.toUpperCase());
  res.json({ routeId: routeId ?? "all", count: buses.length, buses, timestamp: new Date().toISOString() });
});

app.get("/api/map-data", async (req, res) => {
  const routes = await getRouteList("kolkata");
  const polylines = routes.map((r) => ({
    routeId: r.id,
    routeNumber: r.route_number,
    routeName: r.name,
    color: r.color,
    coordinates: (r.polyline ?? []).map(({ lat, lng }) => ({ latitude: lat, longitude: lng })),
  }));
  res.json({ polylines, buses: getCurrentPositions().map(enrichBusWithCrowd), timestamp: new Date().toISOString() });
});

// ── Crowd Reporting (Phase 4 logic, Phase 5 persistence) ──────────────────

app.post("/api/crowd-report", async (req, res) => {
  const { userId, routeNumber, lat, lng, speedKmph, crowd_level } = req.body;
  if (!routeNumber) return res.status(400).json({ error: "Missing routeNumber" });
  if (!crowd_level || !["LOW", "MEDIUM", "HIGH"].includes(crowd_level))
    return res.status(400).json({ error: "crowd_level must be LOW | MEDIUM | HIGH" });
  if (!lat || !lng) return res.status(400).json({ error: "Missing lat/lng" });

  const busPositions = getCurrentPositions();
  const { busId, report } = await crowdStore.addReport(
    { userId, routeId: routeNumber, crowd_level, lat, lng, speedKmph },
    busPositions
  );

  if (busId) {
    const updated = crowdStore.getAggregateCrowdForBus(busId);
    updateBusCrowd(busId, updated.crowd_level);
    // Invalidate Redis crowd cache for this bus
    cache.setCrowdCache(busId, updated);
  }

  const enriched = broadcastLiveUpdate();
  const routeCrowd = crowdStore.getAggregateCrowdForRoute(routeNumber);
  io.emit("crowd:update", { routeId: routeNumber.toUpperCase(), busId, ...routeCrowd, timestamp: new Date().toISOString() });

  console.log(`[Crowd] ${crowd_level} on ${routeNumber} → bus ${busId ?? "none"}`);
  res.status(202).json({ message: "Crowd report accepted", report_id: report.id, assigned_bus: busId, route_crowd: routeCrowd });
});

app.get("/api/crowd-stats", (req, res) => {
  res.json({ ...crowdStore.getAllStats(), timestamp: new Date().toISOString() });
});

app.get("/api/crowd-stats/recent", (req, res) => {
  res.json({ reports: crowdStore.getRecentReports(20), timestamp: new Date().toISOString() });
});

app.post("/api/clear-reports", (req, res) => {
  const count = crowdStore.clearAll();
  for (const bus of getCurrentPositions()) updateBusCrowd(bus.busId, "LOW");
  cache.clearAllLiveBuses();
  broadcastLiveUpdate();
  res.json({ message: "All crowd reports cleared", reports_removed: count });
});

// ── Phase 7: Push Token Registration ───────────────────────────────────────
// In-memory token map (DEMO DATA — persisted to User.pushToken in DB when available)
const pushTokens = new Map(); // userId → expo push token

app.post("/api/push-token", async (req, res) => {
  const { userId, token } = req.body;
  if (!token) return res.status(400).json({ error: "Missing token" });

  const uid = userId ?? `anon-${Date.now()}`;
  pushTokens.set(uid, token);
  console.log(`[Push] Token registered for ${uid}: ${token.slice(0, 20)}…`);

  // Persist to DB if available
  if (dbConnected()) {
    getClient().user.upsert({
      where: { id: uid },
      update: { pushToken: token },
      create: { id: uid, pushToken: token },
    }).catch((e) => console.warn("[Push] DB upsert failed:", e.message));
  }

  res.json({ message: "Push token registered", userId: uid });
});

// STUB: Send a push notification via Expo push service
// In production, call: POST https://exp.host/--/api/v2/push/send
// with { to: token, title, body, sound: "default" }
// Full implementation pending Expo project ID + APNs certificate.
app.post("/api/push-notify", async (req, res) => {
  const { userId, title, body } = req.body;
  const token = pushTokens.get(userId);
  if (!token) return res.status(404).json({ error: "No push token for this user" });

  // DEMO DATA — log instead of calling Expo push service
  console.log(`[Push STUB] Would send to ${userId}: "${title}" — "${body}"`);
  res.json({ message: "Push notification stub — would send to Expo push service", token: token.slice(0, 20) + "…" });
});

// ════════════════════════════════════════════════
//  PHASE 8: SAFETY SHIELD
// ════════════════════════════════════════════════

// ── In-memory SOS log (DEMO DATA — persisted to DB in production) ──────────
const sosLog = new Map(); // sosId → { userId, lat, lng, ts, cancelled }

app.post("/api/sos", (req, res) => {
  const { userId, lat, lng, message } = req.body;
  const sosId = `SOS-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const entry = {
    sosId,
    userId:  userId ?? "anonymous",
    lat:     lat ?? 22.5726,
    lng:     lng ?? 88.3639,
    message: message ?? "SOS",
    ts:      new Date().toISOString(),
    cancelled: false,
    // STUB — in production, Twilio SMS to emergency contacts
    sms_status: "STUB: Twilio SMS not configured (Phase 8 demo)",
  };
  sosLog.set(sosId, entry);
  console.log(`[SOS] 🚨 Alert from ${entry.userId} at ${entry.lat},${entry.lng}`);
  res.json({
    sos_id: sosId,
    message: "SOS received",
    contacts_notified: 0, // STUB
    nearest_help: [
      { name: "Lalbazar Police HQ", phone: "033-2214-3230" },
      { name: "SSKM Hospital",       phone: "033-2223-0111" },
    ],
    note: "DEMO DATA — Twilio SMS integration pending production credentials",
  });
});

app.post("/api/sos/:id/cancel", (req, res) => {
  const entry = sosLog.get(req.params.id);
  if (!entry) return res.status(404).json({ error: "SOS not found" });
  entry.cancelled = true;
  console.log(`[SOS] ✅ Cancelled: ${req.params.id}`);
  res.json({ message: "SOS cancelled", sos_id: req.params.id });
});

// ── Trip Share ────────────────────────────────────────────────────────────
// In-memory share tokens (DEMO DATA — persisted to TripShare table in production)
const shareTokens = new Map(); // token → { busId, routeId, userId, expiresAt }

function generateToken() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

app.post("/api/trip-share", (req, res) => {
  const { userId, busId, routeId } = req.body;

  // Find a live bus to anchor the share (or pick first available)
  const positions = getCurrentPositions();
  const anchorBus = busId
    ? positions.find((b) => b.busId === busId)
    : routeId
    ? positions.find((b) => b.routeId === routeId?.toUpperCase())
    : positions[0];

  const token = generateToken();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 min

  shareTokens.set(token, {
    token,
    userId: userId ?? "anonymous",
    busId:  anchorBus?.busId ?? null,
    routeId: anchorBus?.routeId ?? null,
    expiresAt,
    createdAt: new Date().toISOString(),
  });

  console.log(`[Share] Token ${token} created → bus ${anchorBus?.busId ?? "none"}`);
  res.json({
    token,
    shareUrl: `yatri-go://share/${token}`,
    expiresAt,
    busId: anchorBus?.busId,
    routeId: anchorBus?.routeId,
    note: "DEMO DATA — deeplink requires EAS build for production",
  });
});

app.get("/api/trip-share/:token", (req, res) => {
  const share = shareTokens.get(req.params.token.toUpperCase());
  if (!share) return res.status(404).json({ error: "Share token not found or expired" });

  if (new Date(share.expiresAt) < new Date()) {
    shareTokens.delete(req.params.token.toUpperCase());
    return res.status(404).json({ error: "Share link has expired" });
  }

  // Get latest live position for the shared bus
  const positions = getCurrentPositions();
  const bus = share.busId
    ? positions.find((b) => b.busId === share.busId)
    : positions[0];

  if (!bus) return res.status(404).json({ error: "Bus no longer active" });

  const crowd = crowdStore.getAggregateCrowdForBus(bus.busId);
  res.json({
    token: req.params.token.toUpperCase(),
    routeNumber: bus.routeNumber,
    routeId: bus.routeId,
    currentStop: bus.currentStop,
    nextStop: bus.nextStop,
    etaNextStopMin: bus.etaNextStopMin,
    crowd_level: crowd.crowd_level,
    crowd_label: crowd.crowd_label,
    lat: bus.lat,
    lng: bus.lng,
    timestamp: new Date().toISOString(),
    expiresAt: share.expiresAt,
    sharedBy: share.userId,
  });
});

// ── Phase 5: DB stats ──────────────────────────────────────────────────────
app.get("/api/db-status", async (req, res) => {
  const result = {
    postgres: dbConnected() ? "connected" : "not connected",
    redis: cache.cacheConnected() ? "connected" : "not connected",
  };
  if (dbConnected()) {
    try {
      const prisma = getClient();
      const [routes, stops, buses, reports] = await Promise.all([
        prisma.route.count(),
        prisma.stop.count(),
        prisma.bus.count(),
        prisma.crowdReport.count(),
      ]);
      result.db_counts = { routes, stops, buses, crowd_reports: reports };
    } catch (e) {
      result.db_error = e.message;
    }
  }
  res.json(result);
});

// ════════════════════════════════════════════════
//  AI LAYER  (Phase 6)
// ════════════════════════════════════════════════

/**
 * GET /api/ai/predict-eta?routeId=S12&busId=BUS_S12_01
 * Returns ETA to each remaining stop for the specified live bus.
 * PLACEHOLDER — production replaces the physics model with XGBoost.
 */
app.get("/api/ai/predict-eta", async (req, res) => {
  const { routeId, busId } = req.query;
  if (!routeId) return res.status(400).json({ error: "Missing routeId" });

  // Get bus live position from simulator
  const positions = getCurrentPositions();
  const bus = busId
    ? positions.find((b) => b.busId === busId)
    : positions.find((b) => b.routeId === routeId.toUpperCase());

  if (!bus) return res.status(404).json({ error: "Bus not found on this route" });

  // Get route stops
  const route = await getRouteById(routeId);
  if (!route) return res.status(404).json({ error: "Route not found" });

  const etaPredictions = predictETA(
    route.stops.map((s) => ({ lat: s.lat, lng: s.lng, name: s.name })),
    bus.stopIdx ?? 0,
    bus.progress ?? 0
  );

  res.json({
    busId: bus.busId,
    reg: bus.reg,
    routeId: bus.routeId,
    routeNumber: bus.routeNumber,
    currentStop: bus.currentStop,
    eta_to_stops: etaPredictions,
    model: "physics-heuristic-v1",
    note: "DEMO DATA — Phase 6+ XGBoost model on historical speed data",
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/ai/predict-crowd?routeId=S12
 * Returns AI-predicted crowd level for a route at the current hour.
 * Blends live crowd reports (70%) with time-of-day model (30%).
 * PLACEHOLDER — production uses XGBoost trained on crowd_reports table.
 */
app.get("/api/ai/predict-crowd", (req, res) => {
  const { routeId, hour, day } = req.query;
  if (!routeId) return res.status(400).json({ error: "Missing routeId" });

  const liveReport = crowdStore.getAggregateCrowdForRoute(routeId.toUpperCase());
  const prediction = predictCrowd(
    routeId.toUpperCase(),
    hour ? parseInt(hour) : undefined,
    day ? parseInt(day) : undefined,
    liveReport
  );

  res.json({
    routeId: routeId.toUpperCase(),
    live_reports: liveReport.report_count,
    ...prediction,
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/ai/rank?source=Howrah&destination=Newtown&prefer=comfort
 * Returns AI-ranked search results with crowd predictions, ETAs, and scores.
 */
app.get("/api/ai/rank", (req, res) => {
  const { source, destination, prefer } = req.query;
  if (!source || !destination)
    return res.status(400).json({ error: "Missing source and destination" });

  const rawRoutes = require("./data/kolkata").searchRoutes(source, destination);
  if (!rawRoutes.length) {
    return res.json({ source, destination, found: 0, routes: [] });
  }

  const ranked = rankRoutes(rawRoutes, { prefer });

  res.json({
    source,
    destination,
    found: ranked.length,
    routes: ranked,
    model: "weighted-score-v1",
    note: "DEMO DATA — Phase 9 uses personalised ranking model",
    timestamp: new Date().toISOString(),
  });
});

/**
 * GET /api/ai/journey-summary?routeId=S12
 * Returns a natural-language journey summary for a route.
 * PLACEHOLDER — Phase 9+ uses Gemini Pro to generate personalised summaries.
 */
app.get("/api/ai/journey-summary", async (req, res) => {
  const { routeId } = req.query;
  if (!routeId) return res.status(400).json({ error: "Missing routeId" });

  const route = await getRouteById(routeId.toUpperCase());
  if (!route) return res.status(404).json({ error: "Route not found" });

  const liveReport = crowdStore.getAggregateCrowdForRoute(routeId.toUpperCase());
  const crowd = predictCrowd(routeId.toUpperCase(), undefined, undefined, liveReport);
  const buses = getCurrentPositions().filter((b) => b.routeId === routeId.toUpperCase());
  const eta = buses.length > 0 ? buses[0].etaNextStopMin * route.stops.length : 45;

  const summary = generateJourneySummary(route, crowd, Math.round(eta));

  res.json({
    routeId: routeId.toUpperCase(),
    summary,
    crowd,
    estimated_eta_minutes: Math.round(eta),
    timestamp: new Date().toISOString(),
  });
});

// ── Socket.IO ──────────────────────────────────────────────────────────────
io.on("connection", (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);
  const buses = getCurrentPositions().map(enrichBusWithCrowd);
  socket.emit("live:update", { buses, timestamp: new Date().toISOString() });
  socket.on("subscribe:route", (routeId) => socket.join(`route:${routeId}`));
  socket.on("disconnect", () => console.log(`[Socket] Disconnected: ${socket.id}`));
});

// ════════════════════════════════════════════════
//  STARTUP SEQUENCE
// ════════════════════════════════════════════════

async function bootstrap() {
  const PORT = process.env.PORT || 3000;

  // 1. Try PostgreSQL
  await connectDB();

  // 2. Try Redis
  await cache.connectRedis();

  // 3. Hydrate in-memory crowd store from DB (Phase 5)
  await crowdStore.hydrateFromDB();

  // 4. Start HTTP server
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`\n🚌 YatriGo Backend v1.0.0-phase5 on port ${PORT}`);
    console.log(`   Postgres: ${dbConnected()   ? "✅ connected" : "⚠️  in-memory fallback"}`);
    console.log(`   Redis:    ${cache.cacheConnected() ? "✅ connected" : "⚠️  disabled"}`);
    console.log(`   Health:   http://localhost:${PORT}/api/health`);
    console.log(`   DB status:http://localhost:${PORT}/api/db-status\n`);

    // 5. Start bus simulator — write positions to Redis on each tick
    startSimulator(io, (snapshot) => {
      if (cache.cacheConnected()) {
        for (const bus of snapshot) {
          cache.setLiveBus(bus.busId, bus).catch(() => {});
        }
      }
    });
  });
}

bootstrap().catch((e) => {
  console.error("❌ Server startup failed:", e);
  process.exit(1);
});

module.exports = { app, io };
