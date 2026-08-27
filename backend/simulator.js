// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Bus Position Simulator  (Phase 3)
//
//  Moves every seeded bus smoothly along its route's stop sequence.
//  Emits `live:update` via Socket.IO every TICK_MS milliseconds.
//
//  DEMO DATA — All positions are simulated; replace with real GPS feeds in
//  production (e.g., a CSTC/WBTC GPS API, or passenger device crowdsourcing).
// ─────────────────────────────────────────────────────────────────────────────

const { ROUTES } = require("./data/kolkata");

// ── Tuning constants ──────────────────────────────────────────────────────
const TICK_MS = 2000;         // How often the simulator updates (ms)
const SPEED_PER_TICK = 0.055; // Fraction of the inter-stop segment covered per tick
                               // ~18 ticks/stop × 2s = ~36s per stop ≈ realistic Kolkata pace
                               // Increase for faster demo (e.g., 0.15)

// ── Geometry helpers ──────────────────────────────────────────────────────
/**
 * Linear interpolation between two lat/lng points.
 */
function interpolate(fromStop, toStop, t) {
  return {
    lat: fromStop.lat + t * (toStop.lat - fromStop.lat),
    lng: fromStop.lng + t * (toStop.lng - fromStop.lng),
  };
}

/**
 * Compass bearing (degrees) from point A to point B.
 */
function bearing(lat1, lng1, lat2, lng2) {
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/**
 * Haversine distance in km between two lat/lng points.
 */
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

// ── Build initial bus states ───────────────────────────────────────────────
// DEMO DATA — initial positions are spread across each route for a live demo
const busStates = [];

for (const route of ROUTES) {
  const stops = route.stops;
  for (let b = 0; b < route.buses.length; b++) {
    const bus = route.buses[b];
    // Spread buses evenly across the route so they're not all at stop 0
    const startStopIdx = Math.floor((b / route.buses.length) * (stops.length - 1));
    busStates.push({
      busId:     bus.id,
      reg:       bus.reg,
      capacity:  bus.capacity,
      routeId:   route.id,
      routeNumber: route.route_number,
      routeName: route.name,
      color:     route.color,
      stops,
      stopIdx:   startStopIdx,
      progress:  Math.random() * 0.5, // start mid-segment for variety
      // DEMO DATA — crowd level simulated; Phase 4 uses real crowdsourcing
      crowd_level: "LOW",
      crowd_label: "🟢 Low",
    });
  }
}

// ── Tick: advance all buses by one step ───────────────────────────────────
function tick() {
  for (const bus of busStates) {
    bus.progress += SPEED_PER_TICK;
    if (bus.progress >= 1) {
      bus.progress -= 1;
      bus.stopIdx = (bus.stopIdx + 1) % bus.stops.length;
    }
  }
}

// ── Snapshot: compute current world-position for every bus ────────────────
function getSnapshot() {
  return busStates.map((bus) => {
    const stops   = bus.stops;
    const fromIdx = bus.stopIdx;
    const toIdx   = (bus.stopIdx + 1) % stops.length;
    const from    = stops[fromIdx];
    const to      = stops[toIdx];

    const { lat, lng } = interpolate(from, to, bus.progress);
    const hdg = bearing(from.lat, from.lng, to.lat, to.lng);

    // Ticks remaining until this bus reaches the NEXT stop
    const ticksToNext = Math.ceil((1 - bus.progress) / SPEED_PER_TICK);
    const etaToNextStop = Math.round((ticksToNext * TICK_MS) / 60000); // minutes

    // Distance already covered on this segment (km)
    const segmentKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
    const speedKmph = Math.round(segmentKm / (TICK_MS / 3_600_000) * SPEED_PER_TICK);

    return {
      busId:        bus.busId,
      reg:          bus.reg,
      capacity:     bus.capacity,
      routeId:      bus.routeId,
      routeNumber:  bus.routeNumber,
      routeName:    bus.routeName,
      color:        bus.color,
      lat,
      lng,
      heading:      Math.round(hdg),
      speedKmph:    Math.max(5, Math.min(speedKmph, 60)), // clamp to realistic range
      currentStop:  from.name,
      nextStop:     to.name,
      nextStopLat:  to.lat,
      nextStopLng:  to.lng,
      etaNextStopMin: etaToNextStop,
      progress:     bus.progress,
      stopIdx:      bus.stopIdx,
      crowd_level:  bus.crowd_level,
      crowd_label:  bus.crowd_label,
    };
  });
}

// ── Start the simulator and attach to a Socket.IO instance ───────────────
let _intervalId = null;

/**
 * @param {import('socket.io').Server} io
 * @param {function(Array): void} [onTick]  Optional: called with snapshot after each tick.
 *                                           Server uses this to write positions to Redis.
 */
function startSimulator(io, onTick) {
  if (_intervalId) return; // already running

  console.log(`\n🎮 Bus simulator started — ${busStates.length} buses, tick every ${TICK_MS}ms`);

  _intervalId = setInterval(() => {
    tick();
    const snapshot = getSnapshot();
    // Broadcast to ALL connected clients
    io.emit("live:update", {
      buses: snapshot,
      timestamp: new Date().toISOString(),
      tick_ms: TICK_MS,
    });
    // Optional: write-through to Redis cache
    if (onTick) onTick(snapshot);
  }, TICK_MS);
}

function stopSimulator() {
  if (_intervalId) {
    clearInterval(_intervalId);
    _intervalId = null;
    console.log("🛑 Bus simulator stopped");
  }
}

/**
 * Returns the current position snapshot (used by REST endpoints).
 */
function getCurrentPositions() {
  return getSnapshot();
}

/**
 * Update crowd level for a specific bus (used by Phase 4 crowd reporting).
 */
function updateBusCrowd(busId, crowdLevel) {
  const bus = busStates.find((b) => b.busId === busId);
  if (!bus) return false;
  const labels = { LOW: "🟢 Low", MEDIUM: "🟡 Medium", HIGH: "🔴 High" };
  bus.crowd_level = crowdLevel;
  bus.crowd_label = labels[crowdLevel] ?? "🟢 Low";
  return true;
}

module.exports = {
  startSimulator,
  stopSimulator,
  getCurrentPositions,
  updateBusCrowd,
};
