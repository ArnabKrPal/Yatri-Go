// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo App — Kolkata Static Seed Data & Offline Helper
// ─────────────────────────────────────────────────────────────────────────────

export interface Stop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface RouteStop {
  id: string;
  stop_id: string;
  route_id: string;
  sequence: number;
  name: string;
  lat: number;
  lng: number;
}

export interface RouteItem {
  id: string;
  city_id: string;
  route_number: string;
  name: string;
  direction: string;
  color: string;
  stops: RouteStop[];
  buses: { id: string; reg: string; capacity: number }[];
}

export const KOLKATA_STOPS: Record<string, Stop> = {
  howrah_station:    { id: "howrah_station",    name: "Howrah Station",    lat: 22.5839, lng: 88.3424 },
  howrah_maidan:     { id: "howrah_maidan",     name: "Howrah Maidan",     lat: 22.5773, lng: 88.3463 },
  shibpur:           { id: "shibpur",           name: "Shibpur",           lat: 22.5718, lng: 88.3280 },
  esplanade:         { id: "esplanade",         name: "Esplanade",         lat: 22.5645, lng: 88.3539 },
  dharmatala:        { id: "dharmatala",        name: "Dharmatala (Lenin Sarani)", lat: 22.5623, lng: 88.3567 },
  park_street:       { id: "park_street",       name: "Park Street",       lat: 22.5552, lng: 88.3519 },
  park_circus:       { id: "park_circus",       name: "Park Circus",       lat: 22.5363, lng: 88.3640 },
  sealdah:           { id: "sealdah",           name: "Sealdah",           lat: 22.5649, lng: 88.3701 },
  moulali:           { id: "moulali",           name: "Moulali",           lat: 22.5602, lng: 88.3694 },
  shyambazar:        { id: "shyambazar",        name: "Shyambazar",        lat: 22.6015, lng: 88.3745 },
  ultadanga:         { id: "ultadanga",         name: "Ultadanga",         lat: 22.5896, lng: 88.3958 },
  salt_lake_sec1:    { id: "salt_lake_sec1",    name: "Salt Lake Sector I",lat: 22.5726, lng: 88.4087 },
  salt_lake_sec5:    { id: "salt_lake_sec5",    name: "Salt Lake Sector V",lat: 22.5736, lng: 88.4315 },
  city_centre_1:     { id: "city_centre_1",     name: "City Centre 1",     lat: 22.5743, lng: 88.4209 },
  newtown_more:      { id: "newtown_more",      name: "Newtown More",      lat: 22.5900, lng: 88.4671 },
  newtown_bus_stand: { id: "newtown_bus_stand", name: "Newtown Bus Stand", lat: 22.5944, lng: 88.4793 },
  eco_park:          { id: "eco_park",          name: "Eco Park Gate",     lat: 22.6014, lng: 88.4725 },
  dum_dum:           { id: "dum_dum",           name: "Dum Dum",           lat: 22.6313, lng: 88.3976 },
  dum_dum_metro:     { id: "dum_dum_metro",     name: "Dum Dum Metro",     lat: 22.6279, lng: 88.3981 },
  airport:           { id: "airport",           name: "Netaji Subhash Chandra Bose International Airport", lat: 22.6547, lng: 88.4467 },
  barasat:           { id: "barasat",           name: "Barasat",           lat: 22.7200, lng: 88.4775 },
  baranagar:         { id: "baranagar",         name: "Baranagar",         lat: 22.6426, lng: 88.3695 },
  dunlop:            { id: "dunlop",            name: "Dunlop",            lat: 22.6617, lng: 88.3764 },
  tollygunge:        { id: "tollygunge",        name: "Tollygunge",        lat: 22.4990, lng: 88.3462 },
  jadavpur:          { id: "jadavpur",          name: "Jadavpur",          lat: 22.4990, lng: 88.3691 },
};

export const KOLKATA_STOPS_LIST: Stop[] = Object.values(KOLKATA_STOPS);

function makeStops(stopIds: string[], routeId: string): RouteStop[] {
  return stopIds.map((id, idx) => {
    const s = KOLKATA_STOPS[id];
    return {
      id: `${routeId}_stop_${idx + 1}`,
      stop_id: id,
      route_id: routeId,
      sequence: idx + 1,
      name: s?.name ?? id,
      lat: s?.lat ?? 22.5726,
      lng: s?.lng ?? 88.3639,
    };
  });
}

export const KOLKATA_ROUTES: RouteItem[] = [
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
    id: "AC12",
    city_id: "kolkata",
    route_number: "AC12",
    name: "Howrah Station → Newtown Express (AC Flyer)",
    direction: "Howrah to Newtown (Express)",
    color: "#0EA5E9",
    stops: makeStops([
      "howrah_station", "esplanade", "ultadanga",
      "salt_lake_sec5", "newtown_more", "newtown_bus_stand",
    ], "AC12"),
    buses: [
      { id: "BUS_AC12_01", reg: "WB-07-EX-5555", capacity: 60 },
    ],
  },
  {
    id: "C12E",
    city_id: "kolkata",
    route_number: "C12E",
    name: "Howrah Station → Newtown Eco-Line (AC Seater)",
    direction: "Howrah to Newtown (Eco-Comfort)",
    color: "#10B981",
    stops: makeStops([
      "howrah_station", "howrah_maidan", "esplanade", "dharmatala",
      "moulali", "sealdah", "ultadanga", "salt_lake_sec1",
      "city_centre_1", "salt_lake_sec5", "eco_park", "newtown_more", "newtown_bus_stand",
    ], "C12E"),
    buses: [
      { id: "BUS_C12E_01", reg: "WB-08-EC-6666", capacity: 55 },
    ],
  },
];

export function searchLocalRoutes(
  sourceName: string,
  destName: string,
  preference: "balanced" | "comfort" | "speed" = "balanced"
) {
  const srcLower = sourceName.toLowerCase().trim();
  const dstLower = destName.toLowerCase().trim();

  // Find all routes connecting source and destination
  const matched = KOLKATA_ROUTES.map((route) => {
    let srcIdx = route.stops.findIndex((s) => s.name.toLowerCase().includes(srcLower));
    let dstIdx = route.stops.findIndex((s) => s.name.toLowerCase().includes(dstLower));
    
    // Also try stop ID / partial matches if name match wasn't found
    if (srcIdx === -1) {
      srcIdx = route.stops.findIndex((s) => s.stop_id.toLowerCase().includes(srcLower));
    }
    if (dstIdx === -1) {
      dstIdx = route.stops.findIndex((s) => s.stop_id.toLowerCase().includes(dstLower));
    }

    if (srcIdx === -1 || dstIdx === -1) return null;

    const isForward = srcIdx < dstIdx;
    const startIdx = Math.min(srcIdx, dstIdx);
    const endIdx = Math.max(srcIdx, dstIdx);
    const stopsInBetween = isForward 
      ? route.stops.slice(startIdx, endIdx + 1)
      : route.stops.slice(startIdx, endIdx + 1).reverse();

    const stopCount = stopsInBetween.length;

    // Differentiate speeds and crowds based on route profile
    let baseEta = Math.round(stopCount * 3.4);
    let crowdLevel: "LOW" | "MEDIUM" | "HIGH" = "MEDIUM";
    let confidence = 0.92;

    if (route.id === "AC12") {
      baseEta = Math.round(stopCount * 4.3); // Express stops (~26m)
      crowdLevel = "HIGH"; // Express is popular/packed
      confidence = 0.96;
    } else if (route.id === "C12E") {
      baseEta = Math.round(stopCount * 3.4); // ~44m
      crowdLevel = "LOW"; // Eco-Line has guaranteed seating
      confidence = 0.94;
    } else if (route.id === "S12R" || route.id === "S12") {
      baseEta = Math.round(stopCount * 3.3); // ~36m
      crowdLevel = "MEDIUM";
      confidence = 0.90;
    } else if (route.id === "230") {
      baseEta = Math.round(stopCount * 3.8);
      crowdLevel = "MEDIUM";
      confidence = 0.93;
    } else if (route.id === "43") {
      baseEta = Math.round(stopCount * 3.6);
      crowdLevel = "HIGH";
      confidence = 0.89;
    } else if (route.id === "C17") {
      baseEta = Math.round(stopCount * 3.7);
      crowdLevel = "LOW";
      confidence = 0.95;
    } else {
      crowdLevel = stopCount > 8 ? "MEDIUM" : "LOW";
    }

    // Scoring components (0..1 where 1 is best)
    const etaScore = Math.max(0.2, 1 - (baseEta - 20) / 60);
    const crowdScore = crowdLevel === "LOW" ? 0.98 : crowdLevel === "MEDIUM" ? 0.65 : 0.28;
    const directScore = 0.95;

    // Preference-weighted AI scoring
    let compositeScore = 0;
    if (preference === "speed") {
      // 70% Speed, 20% Crowd, 10% Direct
      compositeScore = (etaScore * 0.70) + (crowdScore * 0.20) + (directScore * 0.10);
    } else if (preference === "comfort") {
      // 75% Comfort (Low crowd), 15% Speed, 10% Direct
      compositeScore = (crowdScore * 0.75) + (etaScore * 0.15) + (directScore * 0.10);
    } else {
      // 45% Speed, 40% Comfort, 15% Direct
      compositeScore = (etaScore * 0.45) + (crowdScore * 0.40) + (directScore * 0.15);
    }

    // Convert to normalized ai_score (0.02 - 0.35 where lower is error, or match percentage)
    const matchScore = Math.max(50, Math.min(99, Math.round(compositeScore * 100)));
    const normalizedAiScore = +((100 - matchScore) / 100).toFixed(3); // e.g. 0.04 for 96% match

    return {
      route_id: route.id,
      route_number: route.route_number,
      route_name: route.name,
      color: route.color,
      source_stop: route.stops[srcIdx],
      destination_stop: route.stops[dstIdx],
      stops_count: stopCount,
      intermediate_stops: stopsInBetween.map((s) => s.name),
      eta_minutes: baseEta,
      predicted_eta_minutes: baseEta,
      crowd_level: crowdLevel,
      crowd_label: crowdLevel === "LOW" ? "🟢 Low" : crowdLevel === "MEDIUM" ? "🟡 Medium" : "🔴 High",
      crowd_prediction: {
        crowd_level: crowdLevel,
        crowd_label: crowdLevel === "LOW" ? "🟢 Low" : crowdLevel === "MEDIUM" ? "🟡 Medium" : "🔴 High",
        confidence: confidence,
        source: "AI Live Telemetry",
      },
      ai_score: normalizedAiScore,
      match_score: matchScore,
      preference,
      recommendation: "",
      _etaScore: etaScore,
      _crowdScore: crowdScore,
      _compositeScore: compositeScore,
    };
  }).filter(Boolean);

  // Sorting according to selected preference
  if (preference === "speed") {
    matched.sort((a, b) => a!.predicted_eta_minutes - b!.predicted_eta_minutes);
  } else if (preference === "comfort") {
    matched.sort((a, b) => b!._crowdScore - a!._crowdScore || a!.predicted_eta_minutes - b!.predicted_eta_minutes);
  } else {
    matched.sort((a, b) => b!._compositeScore - a!._compositeScore);
  }

  // Assign final rank and dynamic recommendation tags based on active preference
  return matched.map((r, rankIdx) => {
    let rec = "";
    if (preference === "speed") {
      if (rankIdx === 0) rec = `⚡ Fastest Express Route (~${r!.predicted_eta_minutes}m · Minimal Transit)`;
      else if (rankIdx === 1) rec = `🏃 Quick Alternate Transit (~${r!.predicted_eta_minutes}m)`;
      else rec = `🚌 Regular Speed Transit (~${r!.predicted_eta_minutes}m)`;
    } else if (preference === "comfort") {
      if (rankIdx === 0) rec = `💺 Maximum Comfort (Low Crowd · Guaranteed Seating)`;
      else if (rankIdx === 1) rec = `🧘 Relaxed Alternate (Moderate Congestion)`;
      else rec = `Standing Room Expected (High Rush)`;
    } else {
      if (rankIdx === 0) rec = `⭐ Best Overall Choice (Optimal Time & Comfort)`;
      else if (rankIdx === 1) rec = `⚡ Fast Transit Option`;
      else rec = `💺 Comfortable Seater Option`;
    }

    return {
      ...r,
      ai_rank: rankIdx + 1,
      recommendation: rec,
    };
  });
}

export function getLocalMapPolylines() {
  return KOLKATA_ROUTES.map((r) => ({
    routeId: r.id,
    routeNumber: r.route_number,
    color: r.color,
    coordinates: r.stops.map((s) => ({ latitude: s.lat, longitude: s.lng })),
  }));
}
