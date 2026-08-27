// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Smart AI Routes Screen  (Phase 9)
//
//  The AI "concierge" screen. Combines Phase 6 route ranking with a premium UI:
//  • Preference selector: Balanced / Comfort / Speed
//  • Auto-search from popular quick-picks + manual from/to
//  • AI-ranked cards with animated score meter, crowd prediction, ETA
//  • "Best right now" hero banner for the #1 ranked route
//  • "Why this ranking?" expandable explanation
// ─────────────────────────────────────────────────────────────────────────────

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  FlatList,
  Modal,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import { COLORS, CROWD_CONFIG, API_BASE, loadSavedApiBase } from "../constants/theme";
import { KOLKATA_STOPS_LIST, searchLocalRoutes } from "../constants/kolkataData";

// ── Types ──────────────────────────────────────────────────────────────────

interface Stop {
  id: string;
  name: string;
}

type Preference = "balanced" | "comfort" | "speed";

interface RankedRoute {
  route_id: string;
  route_number: string;
  route_name: string;
  color: string;
  ai_rank: number;
  ai_score: number;
  recommendation: string;
  predicted_eta_minutes: number;
  stops_count: number;
  crowd_prediction: {
    crowd_level: string;
    crowd_label: string;
    confidence: number;
    source: string;
  };
  source_stop: Stop;
  destination_stop: Stop;
  intermediate_stops: string[];
}

// ── Score meter component ──────────────────────────────────────────────────

function ScoreMeter({ score, color }: { score: number; color: string }) {
  const fillAnim = useRef(new Animated.Value(0)).current;
  // score 0 = best, 1 = worst → fill = (1 - score)
  const fillFraction = Math.max(0, Math.min(1, 1 - score));

  useEffect(() => {
    Animated.timing(fillAnim, {
      toValue: fillFraction,
      duration: 600,
      delay: 200,
      useNativeDriver: false,
    }).start();
  }, [fillAnim, fillFraction]);

  const fillWidth = fillAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View style={scoreMeterStyles.track}>
      <Animated.View style={[scoreMeterStyles.fill, { width: fillWidth, backgroundColor: color }]} />
    </View>
  );
}

const scoreMeterStyles = StyleSheet.create({
  track: { height: 5, backgroundColor: COLORS.bgInput, borderRadius: 3, overflow: "hidden", flex: 1 },
  fill:  { height: 5, borderRadius: 3 },
});

// ── Rank card ──────────────────────────────────────────────────────────────

function RankCard({
  route,
  isTop,
  index,
  onPress,
  showWhy,
  onToggleWhy,
}: {
  route: RankedRoute;
  isTop: boolean;
  index: number;
  onPress: () => void;
  showWhy: boolean;
  onToggleWhy: () => void;
}) {
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 380, delay: index * 100, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 380, delay: index * 100, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, slideAnim, index]);

  const crowd = CROWD_CONFIG[route.crowd_prediction?.crowd_level as keyof typeof CROWD_CONFIG] ?? CROWD_CONFIG.LOW;
  const scoreColor = route.ai_score < 0.3 ? COLORS.green : route.ai_score < 0.6 ? COLORS.amber : COLORS.red;

  const rankLabel: Record<number, string> = { 1: "🥇", 2: "🥈", 3: "🥉" };

  return (
    <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
      {/* Best-right-now hero banner for rank #1 */}
      {isTop && (
        <View style={styles.heroBanner}>
          <Text style={styles.heroBannerText}>✨ Best right now — based on AI + live crowd</Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.rankCard, { borderLeftColor: route.color }, isTop && styles.rankCardTop]}
        onPress={onPress}
        activeOpacity={0.85}
      >
        {/* Header */}
        <View style={styles.rankCardHeader}>
          <View style={styles.rankLeft}>
            <Text style={styles.rankEmoji}>{rankLabel[route.ai_rank] ?? `#${route.ai_rank}`}</Text>
            <View style={[styles.routeNumBadge, { backgroundColor: route.color + "22", borderColor: route.color + "55" }]}>
              <Text style={[styles.routeNum, { color: route.color }]}>{route.route_number}</Text>
            </View>
          </View>
          <View style={[styles.crowdBadge, { backgroundColor: crowd.bg }]}>
            <Text style={[styles.crowdText, { color: crowd.color }]}>{crowd.label}</Text>
          </View>
        </View>

        {/* Recommendation tag */}
        <Text style={[styles.recTag, { color: isTop ? COLORS.green : COLORS.textSecondary }]}>
          {route.recommendation}
        </Text>

        {/* Route name */}
        <Text style={styles.routeName} numberOfLines={1}>{route.route_name}</Text>

        {/* Score meter row */}
        <View style={styles.meterRow}>
          <Text style={[styles.meterLabel, { color: scoreColor }]}>
            Score {(100 - Math.round(route.ai_score * 100))}
          </Text>
          <ScoreMeter score={route.ai_score} color={scoreColor} />
        </View>

        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.statChip}>
            <Text style={styles.statVal}>~{route.predicted_eta_minutes}m</Text>
            <Text style={styles.statLabel}>ETA</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={styles.statVal}>{route.stops_count}</Text>
            <Text style={styles.statLabel}>Stops</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={[styles.statVal, { color: crowd.color }]}>{route.crowd_prediction?.crowd_label ?? "—"}</Text>
            <Text style={styles.statLabel}>Crowd</Text>
          </View>
          <View style={styles.statChip}>
            <Text style={styles.statVal}>{Math.round((route.crowd_prediction?.confidence ?? 0) * 100)}%</Text>
            <Text style={styles.statLabel}>Conf.</Text>
          </View>
        </View>

        {/* Stops: A → B */}
        <View style={styles.stopRow}>
          <View style={[styles.stopDot, { backgroundColor: COLORS.green }]} />
          <Text style={styles.stopName} numberOfLines={1}>{route.source_stop?.name}</Text>
          <Text style={styles.stopArrow}>→</Text>
          <View style={[styles.stopDot, { backgroundColor: COLORS.red }]} />
          <Text style={styles.stopName} numberOfLines={1}>{route.destination_stop?.name}</Text>
        </View>

        {/* Footer */}
        <View style={styles.rankCardFooter}>
          <TouchableOpacity onPress={onToggleWhy} activeOpacity={0.7}>
            <Text style={styles.whyBtn}>{showWhy ? "▲ Hide explanation" : "▼ Why this rank?"}</Text>
          </TouchableOpacity>
          <Text style={styles.viewBtn}>View →</Text>
        </View>

        {/* Why explanation */}
        {showWhy && (
          <View style={styles.whyBox}>
            <Text style={styles.whyTitle}>📊 AI Scoring Breakdown</Text>
            <Text style={styles.whyText}>
              • Crowd weight (40%): {route.crowd_prediction?.crowd_label}{"\n"}
              • ETA weight (40%): ~{route.predicted_eta_minutes} minutes{"\n"}
              • Transfers (20%): Direct route{"\n"}
              • Confidence: {Math.round((route.crowd_prediction?.confidence ?? 0) * 100)}% ({route.crowd_prediction?.source} signal)
            </Text>
            <Text style={styles.whyNote}>
              DEMO: Phase 9+ uses personalised XGBoost model per user history
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Quick-pick pairs — DEMO DATA ──────────────────────────────────────────

const QUICK_PICKS = [
  { from: "Howrah",     to: "Newtown",    emoji: "🏙️" },
  { from: "Esplanade",  to: "Airport",    emoji: "✈️" },
  { from: "Tollygunge", to: "Newtown Bus Stand", emoji: "🌿" },
  { from: "Shyambazar", to: "Esplanade",  emoji: "🎭" },
];

// ── Main screen ────────────────────────────────────────────────────────────

export default function SmartRoutesScreen() {
  const router = useRouter();

  const [pref,      setPref]      = useState<Preference>("balanced");
  const [source,    setSource]    = useState<string>("Howrah");
  const [dest,      setDest]      = useState<string>("Newtown");
  const [routes,    setRoutes]    = useState<RankedRoute[]>([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState<string | null>(null);
  const [whyOpen,   setWhyOpen]   = useState<string | null>(null);
  const [stopModalOpen, setStopModalOpen] = useState<"from" | "to" | null>(null);
  const [allStops, setAllStops] = useState<Stop[]>(KOLKATA_STOPS_LIST);

  const PREFS: { key: Preference; label: string; desc: string }[] = [
    { key: "balanced", label: "⚖️ Balanced", desc: "Best overall" },
    { key: "comfort",  label: "💺 Comfort",  desc: "Least crowded" },
    { key: "speed",    label: "⚡ Speed",    desc: "Fastest route" },
  ];

  // Fetch stops for picker
  useEffect(() => {
    (async () => {
      try {
        const baseUrl = await loadSavedApiBase();
        const r = await fetch(`${baseUrl}/api/stops?city=kolkata`, { signal: AbortSignal.timeout(3000) });
        if (r.ok) {
          const d = await r.json();
          if (d.stops && d.stops.length > 0) setAllStops(d.stops);
        }
      } catch {}
    })();
  }, []);

  const search = useCallback(async (from: string, to: string, preference: Preference) => {
    if (!from || !to || from === to) return;
    setLoading(true);
    setError(null);
    setRoutes([]);
    try {
      const baseUrl = await loadSavedApiBase();
      const url = `${baseUrl}/api/ai/rank?source=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&prefer=${preference}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ranking failed");
      setRoutes(data.routes ?? []);
    } catch {
      // Fallback: local ranking calculation
      const localMatches = searchLocalRoutes(from, to) as unknown as RankedRoute[];
      setRoutes(localMatches ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-search on mount + when preference changes
  useEffect(() => { search(source, dest, pref); }, [pref, source, dest, search]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>🤖 Smart Routes</Text>
        <Text style={styles.headerSub}>AI-ranked by crowd, ETA & comfort · Kolkata</Text>
      </View>

      {/* ── Preference pills ── */}
      <View style={styles.prefRow}>
        {PREFS.map((p) => (
          <TouchableOpacity
            key={p.key}
            style={[styles.prefPill, pref === p.key && styles.prefPillActive]}
            onPress={() => setPref(p.key)}
            activeOpacity={0.8}
          >
            <Text style={[styles.prefLabel, pref === p.key && styles.prefLabelActive]}>{p.label}</Text>
            <Text style={[styles.prefDesc, pref === p.key && { color: COLORS.textPrimary }]}>{p.desc}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── From / To pickers ── */}
      <View style={styles.fromToRow}>
        <TouchableOpacity style={styles.stopPill} onPress={() => setStopModalOpen("from")} activeOpacity={0.8}>
          <Text style={styles.stopPillIcon}>🟢</Text>
          <Text style={styles.stopPillName} numberOfLines={1}>{source}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.swapBtn}
          onPress={() => { const tmp = source; setSource(dest); setDest(tmp); }}
          activeOpacity={0.8}
        >
          <Text style={styles.swapBtnText}>⇄</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stopPill} onPress={() => setStopModalOpen("to")} activeOpacity={0.8}>
          <Text style={styles.stopPillIcon}>🔴</Text>
          <Text style={styles.stopPillName} numberOfLines={1}>{dest}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Quick picks ── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickPicksScroll}>
        {QUICK_PICKS.map((q) => (
          <TouchableOpacity
            key={q.from + q.to}
            style={styles.quickPickChip}
            onPress={() => { setSource(q.from); setDest(q.to); }}
            activeOpacity={0.8}
          >
            <Text style={styles.quickPickEmoji}>{q.emoji}</Text>
            <Text style={styles.quickPickText}>{q.from} → {q.to}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Results ── */}
      {loading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={COLORS.blue} size="large" />
          <Text style={styles.loadingText}>AI ranking routes…</Text>
        </View>
      )}

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => search(source, dest, pref)} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {!loading && routes.length === 0 && !error && (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>😕 No routes found for this journey</Text>
          <Text style={styles.emptySubText}>Try different stops or check the full route list</Text>
        </View>
      )}

      {routes.map((route, i) => (
        <RankCard
          key={route.route_id}
          route={route}
          isTop={i === 0}
          index={i}
          onPress={() => router.push(`/route/${route.route_id}`)}
          showWhy={whyOpen === route.route_id}
          onToggleWhy={() => setWhyOpen(whyOpen === route.route_id ? null : route.route_id)}
        />
      ))}

      {routes.length > 0 && (
        <Text style={styles.modelNote}>
          🤖 Ranked by weighted-score-v1 · DEMO — Phase 9+ uses personalised model
        </Text>
      )}

      <View style={{ height: 40 }} />

      {/* ── Stop picker modal ── */}
      <Modal
        visible={stopModalOpen !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setStopModalOpen(null)}
      >
        <View style={styles.modal}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              {stopModalOpen === "from" ? "🟢 From stop" : "🔴 To stop"}
            </Text>
            <FlatList
              data={allStops}
              keyExtractor={(s) => s.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => {
                    if (stopModalOpen === "from") setSource(item.name);
                    else setDest(item.name);
                    setStopModalOpen(null);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.modalItemText}>{item.name}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.emptyText}>Loading stops…</Text>}
            />
            <TouchableOpacity style={styles.modalClose} onPress={() => setStopModalOpen(null)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content:   { padding: 20, paddingTop: 16 },

  header:    { marginBottom: 20 },
  headerTitle: { color: COLORS.textPrimary, fontSize: 26, fontWeight: "900" },
  headerSub:   { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },

  prefRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  prefPill: {
    flex: 1, backgroundColor: COLORS.bgCard, borderRadius: 12, padding: 12,
    alignItems: "center", borderWidth: 1, borderColor: COLORS.border,
  },
  prefPillActive:  { backgroundColor: COLORS.blue + "22", borderColor: COLORS.blue + "66" },
  prefLabel:       { color: COLORS.textSecondary, fontSize: 13, fontWeight: "700" },
  prefLabelActive: { color: COLORS.blue },
  prefDesc:        { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },

  fromToRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 14 },
  stopPill: {
    flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: COLORS.bgCard, borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  stopPillIcon: { fontSize: 14 },
  stopPillName: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "700", flex: 1 },
  swapBtn:     { backgroundColor: COLORS.bgInput, borderRadius: 10, width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  swapBtnText: { color: COLORS.textSecondary, fontSize: 18 },

  quickPicksScroll: { marginBottom: 20 },
  quickPickChip: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: COLORS.bgCard, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 14,
    borderWidth: 1, borderColor: COLORS.border, marginRight: 8,
  },
  quickPickEmoji: { fontSize: 14 },
  quickPickText:  { color: COLORS.textSecondary, fontSize: 12, fontWeight: "600" },

  loadingBox: { alignItems: "center", gap: 14, paddingVertical: 40 },
  loadingText: { color: COLORS.textSecondary, fontSize: 14 },

  errorBox:    { backgroundColor: COLORS.red + "18", borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: COLORS.red + "44", alignItems: "center", gap: 12 },
  errorText:   { color: COLORS.red, fontSize: 14 },
  retryBtn:    { backgroundColor: COLORS.bgInput, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 },
  retryBtnText:{ color: COLORS.textPrimary, fontWeight: "700" },

  emptyBox:    { alignItems: "center", paddingVertical: 40 },
  emptyText:   { color: COLORS.textSecondary, fontSize: 15, fontWeight: "700" },
  emptySubText:{ color: COLORS.textMuted, fontSize: 13, marginTop: 6 },

  // Rank card
  heroBanner: {
    backgroundColor: COLORS.green + "18", borderRadius: 12, borderWidth: 1,
    borderColor: COLORS.green + "44", padding: 10, marginBottom: 6, alignItems: "center",
  },
  heroBannerText: { color: COLORS.green, fontSize: 12, fontWeight: "700" },

  rankCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 16, padding: 18,
    borderLeftWidth: 4, borderWidth: 1, borderColor: COLORS.border, marginBottom: 14,
  },
  rankCardTop: { borderColor: COLORS.green + "44" },

  rankCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  rankLeft:       { flexDirection: "row", alignItems: "center", gap: 10 },
  rankEmoji:      { fontSize: 22 },
  routeNumBadge:  { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  routeNum:       { fontSize: 14, fontWeight: "900" },
  crowdBadge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  crowdText:      { fontSize: 12, fontWeight: "700" },

  recTag:   { fontSize: 12, fontWeight: "700", marginBottom: 4 },
  routeName:{ color: COLORS.textPrimary, fontSize: 15, fontWeight: "700", marginBottom: 10 },

  meterRow:  { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  meterLabel:{ fontSize: 12, fontWeight: "800", width: 62 },

  statsRow:  { flexDirection: "row", gap: 8, marginBottom: 12 },
  statChip:  { flex: 1, backgroundColor: COLORS.bgInput, borderRadius: 10, padding: 10, alignItems: "center" },
  statVal:   { color: COLORS.textPrimary, fontSize: 14, fontWeight: "800" },
  statLabel: { color: COLORS.textMuted, fontSize: 10, marginTop: 2 },

  stopRow:  { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
  stopDot:  { width: 8, height: 8, borderRadius: 4 },
  stopName: { color: COLORS.textSecondary, fontSize: 13, flex: 1 },
  stopArrow:{ color: COLORS.textMuted, fontSize: 14 },

  rankCardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  whyBtn:  { color: COLORS.indigo, fontSize: 12, fontWeight: "600" },
  viewBtn: { color: COLORS.blue, fontSize: 12, fontWeight: "700" },

  whyBox:  { backgroundColor: COLORS.bgInput, borderRadius: 10, padding: 12, marginTop: 12 },
  whyTitle:{ color: COLORS.textSecondary, fontSize: 12, fontWeight: "700", marginBottom: 6 },
  whyText: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 20 },
  whyNote: { color: COLORS.textMuted, fontSize: 10, fontStyle: "italic", marginTop: 6 },

  modelNote: { color: COLORS.textMuted, fontSize: 11, textAlign: "center", marginTop: 4 },

  // Modal
  modal:       { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "flex-end" },
  modalSheet:  { backgroundColor: COLORS.bgCard, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "70%", paddingBottom: 24 },
  modalTitle:  { color: COLORS.textPrimary, fontSize: 17, fontWeight: "900", padding: 20, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalItem:   { paddingVertical: 16, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border + "66" },
  modalItemText:{ color: COLORS.textPrimary, fontSize: 15, fontWeight: "600" },
  modalClose:  { marginHorizontal: 20, marginTop: 14, backgroundColor: COLORS.bgInput, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  modalCloseText:{ color: COLORS.textPrimary, fontWeight: "700", fontSize: 15 },
});
