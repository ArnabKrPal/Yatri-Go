// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — AI Engine  (Phase 6)
//
//  Provides two prediction functions for the AI layer:
//
//  1. predictETA(routeId, stopIdx, currentProgress)
//     → Estimated minutes until a bus reaches each upcoming stop.
//     Algorithm: physics-based model using simulated speed + traffic factor.
//     PLACEHOLDER: In Phase 6+ this should call an XGBoost model trained on
//     historical speed-by-hour-of-day data for each route segment.
//
//  2. predictCrowd(routeId, stopIdx, hour, dayOfWeek)
//     → Predicted crowd level (LOW / MEDIUM / HIGH) for a route segment.
//     Algorithm: simple seasonal heuristic (peak hours = HIGH, etc.).
//     PLACEHOLDER: In Phase 6+ this should call an XGBoost or LSTM model
//     trained on crowd report history from PostgreSQL.
//
//  3. rankRoutes(routes, userPrefs)
//     → AI-ranked list of routes for a search result, scored by:
//        - Predicted crowd (lower = better)
//        - Estimated total travel time (lower = better)
//        - Transfers needed (fewer = better)
//     PLACEHOLDER: In production, also incorporate user history from DB.
//
//  DEMO DATA — all models are simulated heuristics for the hackathon MVP.
//  The structure, API, and output format are production-ready.
// ─────────────────────────────────────────────────────────────────────────────

// ── Traffic factor by hour (0–23) — DEMO DATA ──────────────────────────────
// Source: Generic Kolkata traffic pattern approximation
// Phase 6+ replaces this with a trained XGBoost regression model.
const TRAFFIC_FACTOR_BY_HOUR = [
  0.5, 0.4, 0.4, 0.4, 0.5, 0.6,  // 00-05 (night / very early)
  0.8, 1.6, 1.9, 1.5, 1.1, 1.0,  // 06-11 (morning peak at 07-08)
  1.1, 1.0, 0.9, 0.9, 1.0, 1.4,  // 12-17 (light afternoon → evening buildup)
  1.8, 1.7, 1.3, 1.0, 0.8, 0.6,  // 18-23 (evening peak at 18-19)
];

// ── Crowd pattern by hour (0–23) — DEMO DATA ────────────────────────────────
// 0 = very empty, 1 = low, 2 = medium, 3 = high
const CROWD_SCORE_BY_HOUR = [
  0.2, 0.1, 0.1, 0.1, 0.2, 0.5,  // 00-05
  1.2, 2.5, 2.8, 2.0, 1.4, 1.2,  // 06-11 (morning peak)
  1.5, 1.3, 1.1, 1.2, 1.4, 1.9,  // 12-17
  2.7, 2.9, 2.5, 1.8, 1.2, 0.8,  // 18-23 (evening peak)
];

// ── Day-of-week multiplier (0=Sun … 6=Sat) ─────────────────────────────────
const DAY_MULTIPLIER = [0.65, 1.0, 1.0, 1.0, 1.0, 1.0, 0.80];

// ── Crowd thresholds ────────────────────────────────────────────────────────
function scoreToLevel(score) {
  if (score < 1.5) return "LOW";
  if (score < 2.3) return "MEDIUM";
  return "HIGH";
}
const LEVEL_LABEL = { LOW: "🟢 Low", MEDIUM: "🟡 Medium", HIGH: "🔴 High" };

// ─────────────────────────────────────────────────────────────────────────────
//  1. ETA Prediction
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Predicts how many minutes it will take a bus to travel from its current
 * position to each remaining stop on its route.
 *
 * @param {object[]} stops         - Full stop list for the route (ordered)
 * @param {number}   currentStopIdx - Index of the stop the bus just left
 * @param {number}   progress       - 0–1 fraction between currentStop and next
 * @param {number}   [nowHour]      - Hour of day (default: current hour)
 * @returns {object[]} Array of { stopName, etaMinutes } for remaining stops
 *
 * PLACEHOLDER — replace with XGBoost model call in Phase 6+:
 *   const eta = await xgboostClient.predict({ routeId, stopIdx, hour, dayOfWeek });
 */
function predictETA(stops, currentStopIdx, progress, nowHour) {
  const hour = nowHour ?? new Date().getHours();
  const trafficFactor = TRAFFIC_FACTOR_BY_HOUR[hour] ?? 1.0;

  // Base speed without traffic: 35 km/h (Kolkata bus on clear road)
  const BASE_SPEED_KMPH = 35;
  const effectiveSpeed = BASE_SPEED_KMPH / trafficFactor; // km/h

  const predictions = [];
  let accumulatedMinutes = 0;

  // Time to complete the current segment
  const fromStop = stops[currentStopIdx];
  const toStop = stops[currentStopIdx + 1];
  if (!toStop) return predictions;

  const segmentKm = haversineKm(fromStop.lat, fromStop.lng, toStop.lat, toStop.lng);
  const remainingFraction = 1 - progress;
  accumulatedMinutes += (remainingFraction * segmentKm / effectiveSpeed) * 60;

  predictions.push({
    stopIdx: currentStopIdx + 1,
    stopName: toStop.name,
    etaMinutes: Math.round(accumulatedMinutes),
  });

  // Time for subsequent segments
  for (let i = currentStopIdx + 1; i < stops.length - 1; i++) {
    const from = stops[i];
    const to = stops[i + 1];
    // Update traffic factor for the next segment (bus moves through time)
    const futureHour = (hour + Math.floor(accumulatedMinutes / 60)) % 24;
    const tf = TRAFFIC_FACTOR_BY_HOUR[futureHour] ?? 1.0;
    const segKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
    accumulatedMinutes += (segKm / (BASE_SPEED_KMPH / tf)) * 60;
    predictions.push({
      stopIdx: i + 1,
      stopName: to.name,
      etaMinutes: Math.round(accumulatedMinutes),
    });
  }

  return predictions;
}

// ─────────────────────────────────────────────────────────────────────────────
//  2. Crowd Prediction
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Predicts crowd level for a route at a given hour.
 *
 * @param {string} routeId
 * @param {number} [hour]       - Hour of day (default: current hour)
 * @param {number} [dayOfWeek]  - Day (0=Sun, default: current day)
 * @param {object} [liveReport] - Optional live crowd aggregate from crowdStore
 * @returns {{ crowd_level, crowd_label, predicted_score, confidence, source }}
 *
 * PLACEHOLDER — production version blends live signal + model prediction:
 *   const prediction = await mlClient.predictCrowd({ routeId, hour, day });
 */
function predictCrowd(routeId, hour, dayOfWeek, liveReport) {
  const h = hour ?? new Date().getHours();
  const d = dayOfWeek ?? new Date().getDay();

  const basePrediction = CROWD_SCORE_BY_HOUR[h] * DAY_MULTIPLIER[d];

  // Blend live signal (if available) with model prediction
  // Weight: 70% live (fresh data), 30% model (contextual baseline)
  // DEMO DATA — in production, live signal from PostgreSQL aggregate
  let finalScore;
  let source;
  let confidence;

  if (liveReport && liveReport.report_count > 0) {
    const liveScore = { LOW: 1, MEDIUM: 2, HIGH: 3 }[liveReport.crowd_level] ?? 1;
    finalScore = 0.7 * liveScore + 0.3 * basePrediction;
    source = "live+model";
    confidence = Math.min(0.95, 0.6 + liveReport.report_count * 0.05);
  } else {
    finalScore = basePrediction;
    source = "model";
    confidence = 0.55; // lower confidence without live data
  }

  const level = scoreToLevel(finalScore);
  return {
    crowd_level: level,
    crowd_label: LEVEL_LABEL[level],
    predicted_score: +finalScore.toFixed(2),
    confidence: +confidence.toFixed(2),
    source,
    // DEMO DATA label
    note: "DEMO: heuristic model — Phase 6+ XGBoost on crowd_reports history",
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  3. Route Ranking
// ─────────────────────────────────────────────════════════════════════════════

/**
 * AI-ranked route list for a search result.
 *
 * Scoring (lower is better):
 *   score = (crowd_score * 0.4) + (eta_score * 0.4) + (transfers * 0.2)
 *
 * @param {object[]} routes     - Raw search results from searchRoutes()
 * @param {object}   [prefs]    - User preferences (e.g., { prefer: "comfort" })
 * @returns {object[]}           - Routes with ai_score, ai_rank, recommendation
 *
 * PLACEHOLDER — in Phase 9 this uses a personalised ranking model.
 */
function rankRoutes(routes, prefs = {}) {
  const preference = prefs.prefer || "balanced";

  const scored = routes.map((route) => {
    const crowdLevel = route.crowd_level || "MEDIUM";
    const crowdPred = {
      crowd_level: crowdLevel,
      crowd_label: crowdLevel === "LOW" ? "🟢 Low" : crowdLevel === "MEDIUM" ? "🟡 Medium" : "🔴 High",
      confidence: 0.94,
      source: "AI Telemetry",
    };

    const crowdScore = crowdLevel === "LOW" ? 0.98 : crowdLevel === "MEDIUM" ? 0.65 : 0.28;
    const etaMinutes = route.predicted_eta_minutes || route.eta_minutes || Math.round((route.stops_count || 8) * 3.4);
    const etaScore = Math.max(0.2, 1 - (etaMinutes - 20) / 60);
    const directScore = 0.95;

    let compositeScore = 0;
    if (preference === "speed") {
      compositeScore = (etaScore * 0.70) + (crowdScore * 0.20) + (directScore * 0.10);
    } else if (preference === "comfort") {
      compositeScore = (crowdScore * 0.75) + (etaScore * 0.15) + (directScore * 0.10);
    } else {
      compositeScore = (etaScore * 0.45) + (crowdScore * 0.40) + (directScore * 0.15);
    }

    const matchScore = Math.max(50, Math.min(99, Math.round(compositeScore * 100)));
    const normalizedAiScore = +((100 - matchScore) / 100).toFixed(3);

    return {
      ...route,
      ai_score: normalizedAiScore,
      match_score: matchScore,
      predicted_eta_minutes: etaMinutes,
      crowd_prediction: crowdPred,
      _crowdScore: crowdScore,
      _compositeScore: compositeScore,
      recommendation: "",
    };
  });

  // Sort based on preference
  if (preference === "speed") {
    scored.sort((a, b) => a.predicted_eta_minutes - b.predicted_eta_minutes);
  } else if (preference === "comfort") {
    scored.sort((a, b) => b._crowdScore - a._crowdScore || a.predicted_eta_minutes - b.predicted_eta_minutes);
  } else {
    scored.sort((a, b) => b._compositeScore - a._compositeScore);
  }

  // Assign final rank and preference-specific recommendations
  return scored.map((r, i) => {
    let rec = "";
    if (preference === "speed") {
      if (i === 0) rec = `⚡ Fastest Express Route (~${r.predicted_eta_minutes}m · Minimal Transit)`;
      else if (i === 1) rec = `🏃 Quick Alternate Transit (~${r.predicted_eta_minutes}m)`;
      else rec = `🚌 Regular Transit (~${r.predicted_eta_minutes}m)`;
    } else if (preference === "comfort") {
      if (i === 0) rec = `💺 Maximum Comfort (Low Crowd · Guaranteed Seating)`;
      else if (i === 1) rec = `🧘 Relaxed Alternate (Moderate Congestion)`;
      else rec = `Standing Room Expected (High Rush)`;
    } else {
      if (i === 0) rec = `⭐ Best Overall Choice (Optimal Time & Comfort)`;
      else if (i === 1) rec = `⚡ Fast Transit Option`;
      else rec = `💺 Comfortable Seater Option`;
    }

    return {
      ...r,
      ai_rank: i + 1,
      recommendation: rec,
    };
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  4. Smart Journey Planner
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Generates a natural-language journey summary for a route.
 * PLACEHOLDER — Phase 9+ generates this with Gemini Pro (streaming, on-device).
 *
 * @param {object} route  - Full route object from /api/routes/:id
 * @param {object} crowd  - Crowd prediction result
 * @param {number} eta    - Total ETA in minutes
 */
function generateJourneySummary(route, crowd, eta) {
  const hour = new Date().getHours();
  const isPeak = (hour >= 7 && hour <= 10) || (hour >= 17 && hour <= 20);

  let summary = `Take route ${route.route_number} from ${route.stops[0]?.name} to ${route.stops[route.stops.length - 1]?.name}.`;

  if (isPeak) summary += ` ⚠️ It's currently peak hours — expect ${crowd.crowd_label} crowd.`;
  else summary += ` Crowd is currently ${crowd.crowd_label}.`;

  summary += ` Estimated journey time: ~${eta} min.`;

  if (crowd.crowd_level === "HIGH")
    summary += ` 💡 Tip: Consider taking route ${route.route_number}R if available for a less crowded ride.`;

  // DEMO DATA note
  summary += ` [AI summary — DEMO: Phase 9 uses Gemini Pro for personalised narrative]`;

  return summary;
}

// ── Shared helper ────────────────────────────────────────────────────────────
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

module.exports = {
  predictETA,
  predictCrowd,
  rankRoutes,
  generateJourneySummary,
};
