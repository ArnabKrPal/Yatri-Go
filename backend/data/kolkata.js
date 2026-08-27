// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Kolkata Seed Data
//  DEMO DATA — replace with real DB queries in Phase 5+
//
//  Data model mirrors the full schema (city_id as FK everywhere) so
//  adding other cities later requires no structural changes.
//
//  Stop lat/lng are representative / approximate, NOT survey-grade.
//  DEMO DATA — verify with official WBTC/CSTC route maps before production.
// ─────────────────────────────────────────────────────────────────────────────

// ── Master stop registry for Kolkata ────────────────────────────────────────
// Each stop has a canonical ID used across routes for deduplication
const STOPS = {
  // West bank / Howrah
  howrah_station:         { id: "howrah_station",         name: "Howrah Station",         lat: 22.5839, lng: 88.3424 },
  howrah_maidan:          { id: "howrah_maidan",           name: "Howrah Maidan",           lat: 22.5773, lng: 88.3463 },
  shibpur:                { id: "shibpur",                 name: "Shibpur",                 lat: 22.5718, lng: 88.3280 },

  // Central / south
  esplanade:              { id: "esplanade",               name: "Esplanade",               lat: 22.5645, lng: 88.3539 },
  dharmatala:             { id: "dharmatala",              name: "Dharmatala (Lenin Sarani)",lat: 22.5623, lng: 88.3567 },
  park_street:            { id: "park_street",             name: "Park Street",             lat: 22.5552, lng: 88.3519 },
  park_circus:            { id: "park_circus",             name: "Park Circus",             lat: 22.5363, lng: 88.3640 },
  sealdah:                { id: "sealdah",                 name: "Sealdah",                 lat: 22.5649, lng: 88.3701 },
  moulali:                { id: "moulali",                 name: "Moulali",                 lat: 22.5602, lng: 88.3694 },
  shyambazar:             { id: "shyambazar",              name: "Shyambazar",              lat: 22.6015, lng: 88.3745 },
  ultadanga:              { id: "ultadanga",               name: "Ultadanga",               lat: 22.5896, lng: 88.3958 },

  // East / Salt Lake / Newtown
  salt_lake_sec1:         { id: "salt_lake_sec1",          name: "Salt Lake Sector I",      lat: 22.5726, lng: 88.4087 },
  salt_lake_sec5:         { id: "salt_lake_sec5",          name: "Salt Lake Sector V",      lat: 22.5736, lng: 88.4315 },
  city_centre_1:          { id: "city_centre_1",           name: "City Centre 1",           lat: 22.5743, lng: 88.4209 },
  newtown_more:           { id: "newtown_more",            name: "Newtown More",            lat: 22.5900, lng: 88.4671 },
  newtown_bus_stand:      { id: "newtown_bus_stand",       name: "Newtown Bus Stand",       lat: 22.5944, lng: 88.4793 },
  eco_park:               { id: "eco_park",                name: "Eco Park Gate",           lat: 22.6014, lng: 88.4725 },

  // North
  dum_dum:                { id: "dum_dum",                 name: "Dum Dum",                 lat: 22.6313, lng: 88.3976 },
  dum_dum_metro:          { id: "dum_dum_metro",           name: "Dum Dum Metro",           lat: 22.6279, lng: 88.3981 },
  airport:                { id: "airport",                 name: "Netaji Subhash Chandra Bose International Airport", lat: 22.6547, lng: 88.4467 },
  barasat:                { id: "barasat",                 name: "Barasat",                 lat: 22.7200, lng: 88.4775 },
  baranagar:              { id: "baranagar",               name: "Baranagar",               lat: 22.6426, lng: 88.3695 },
  dunlop:                 { id: "dunlop",                  name: "Dunlop",                  lat: 22.6617, lng: 88.3764 },

  // South
  tollygunge:             { id: "tollygunge",              name: "Tollygunge",              lat: 22.4990, lng: 88.3462 },
  jadavpur:               { id: "jadavpur",                name: "Jadavpur",                lat: 22.4990, lng: 88.3691 },
};

// ── Helper to build stop objects with sequence numbers ────────────────────
function makeStops(stopIds, routeId) {
  return stopIds.map((id, idx) => ({
    id: `${routeId}_stop_${idx + 1}`,
    stop_id: id,
    route_id: routeId,
    sequence: idx + 1,
    ...STOPS[id],
  }));
}

// ── DEMO DATA — 7 realistic Kolkata bus routes ────────────────────────────
// DEMO DATA — replace with real DB queries in Phase 5+
const ROUTES = [
  {
    id: "S12",
    city_id: "kolkata",
    route_number: "S12",
    name: "Newtown Bus Stand → Howrah Station",
    direction: "Newtown to Howrah",
    color: "#3B82F6",
    stops: makeStops([
      "newtown_bus_stand", "newtown_more", "eco_park",
      "salt_lake_sec5", "city_centre_1", "salt_lake_sec1",
      "ultadanga", "sealdah", "moulali",
      "dharmatala", "esplanade", "howrah_station",
    ], "S12"),
    // DEMO DATA — simulated bus; Phase 3+ uses live Socket.IO positions
    buses: [
      { id: "BUS_S12_01", reg: "WB-01-AB-1234", capacity: 70 },
      { id: "BUS_S12_02", reg: "WB-01-AB-1235", capacity: 70 },
    ],
  },
  {
    id: "S12R",
    city_id: "kolkata",
    route_number: "S12R",
    name: "Howrah Station → Newtown Bus Stand",
    direction: "Howrah to Newtown",
    color: "#6366F1",
    stops: makeStops([
      "howrah_station", "esplanade", "dharmatala",
      "moulali", "sealdah", "ultadanga",
      "salt_lake_sec1", "city_centre_1", "salt_lake_sec5",
      "eco_park", "newtown_more", "newtown_bus_stand",
    ], "S12R"),
    buses: [
      { id: "BUS_S12R_01", reg: "WB-01-AB-1236", capacity: 70 },
    ],
  },
  {
    id: "230",
    city_id: "kolkata",
    route_number: "230",
    name: "Howrah Station → NSCBI Airport",
    direction: "Howrah to Airport",
    color: "#10B981",
    stops: makeStops([
      "howrah_station", "esplanade", "dharmatala",
      "sealdah", "shyambazar", "dum_dum_metro",
      "dum_dum", "airport",
    ], "230"),
    buses: [
      { id: "BUS_230_01", reg: "WB-02-CD-5678", capacity: 80 },
      { id: "BUS_230_02", reg: "WB-02-CD-5679", capacity: 80 },
    ],
  },
  {
    id: "45",
    city_id: "kolkata",
    route_number: "45",
    name: "Howrah Station → Park Circus",
    direction: "Howrah to Park Circus",
    color: "#F59E0B",
    stops: makeStops([
      "howrah_station", "howrah_maidan", "esplanade",
      "park_street", "park_circus",
    ], "45"),
    buses: [
      { id: "BUS_45_01", reg: "WB-03-EF-1111", capacity: 60 },
    ],
  },
  {
    id: "C21",
    city_id: "kolkata",
    route_number: "C21",
    name: "Howrah Station → Salt Lake Sector V",
    direction: "Howrah to Salt Lake",
    color: "#8B5CF6",
    stops: makeStops([
      "howrah_station", "esplanade", "moulali",
      "sealdah", "ultadanga", "salt_lake_sec1",
      "city_centre_1", "salt_lake_sec5",
    ], "C21"),
    buses: [
      { id: "BUS_C21_01", reg: "WB-04-GH-2222", capacity: 75 },
      { id: "BUS_C21_02", reg: "WB-04-GH-2223", capacity: 75 },
    ],
  },
  {
    id: "43",
    city_id: "kolkata",
    route_number: "43",
    name: "Esplanade → Barasat",
    direction: "Esplanade to Barasat",
    color: "#EF4444",
    stops: makeStops([
      "esplanade", "sealdah", "shyambazar",
      "dum_dum_metro", "dum_dum", "barasat",
    ], "43"),
    buses: [
      { id: "BUS_43_01", reg: "WB-05-IJ-3333", capacity: 65 },
    ],
  },
  {
    id: "C17",
    city_id: "kolkata",
    route_number: "C17",
    name: "Tollygunge → Newtown Bus Stand",
    direction: "South to Newtown",
    color: "#06B6D4",
    stops: makeStops([
      "tollygunge", "jadavpur", "park_circus",
      "park_street", "esplanade", "sealdah",
      "ultadanga", "salt_lake_sec1", "city_centre_1",
      "salt_lake_sec5", "newtown_more", "newtown_bus_stand",
    ], "C17"),
    buses: [
      { id: "BUS_C17_01", reg: "WB-06-KL-4444", capacity: 70 },
      { id: "BUS_C17_02", reg: "WB-06-KL-4445", capacity: 70 },
    ],
  },
];

// ── Search helper ─────────────────────────────────────────────────────────
/**
 * Find all routes where the source stop appears BEFORE the destination stop.
 * Matching is case-insensitive partial match on stop name.
 *
 * @param {string} source  - partial stop name (e.g., "Howrah")
 * @param {string} dest    - partial stop name (e.g., "Newtown")
 * @returns {Array}        - matching routes with matchedSource/matchedDest info
 */
function searchRoutes(source, dest) {
  const srcLower = source.toLowerCase().trim();
  const dstLower = dest.toLowerCase().trim();

  return ROUTES
    .map((route) => {
      const srcIdx = route.stops.findIndex((s) =>
        s.name.toLowerCase().includes(srcLower)
      );
      const dstIdx = route.stops.findIndex((s) =>
        s.name.toLowerCase().includes(dstLower)
      );

      if (srcIdx === -1 || dstIdx === -1 || srcIdx >= dstIdx) return null;

      // Count stops between source and destination
      const stopsInBetween = route.stops.slice(srcIdx, dstIdx + 1);

      return {
        route_id: route.id,
        route_number: route.route_number,
        route_name: route.name,
        color: route.color,
        source_stop: route.stops[srcIdx],
        destination_stop: route.stops[dstIdx],
        stops_count: stopsInBetween.length,
        intermediate_stops: stopsInBetween.map((s) => s.name),
        // DEMO DATA — placeholder ETA until Phase 6 AI integration
        eta_minutes: Math.round(stopsInBetween.length * 3.5),
        // DEMO DATA — crowd level until Phase 4 crowdsourcing
        crowd_level: "LOW",
        crowd_label: "🟢 Low",
        // Phase 9 ranking score — placeholder
        score: null,
      };
    })
    .filter(Boolean);
}

module.exports = { ROUTES, STOPS, searchRoutes };
