// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Search Screen (Phase 2)
//
//  Features:
//  • Autocomplete stop picker for source & destination (fetched from /api/stops)
//  • Search via GET /api/search — shows matching route cards
//  • Route cards display: route number, direction, stops count, placeholder ETA/crowd
//  • Tapping a route card navigates to Route Detail screen
//  • Smooth animations, premium dark UI
// ─────────────────────────────────────────────────────────────────────────────

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Animated,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from "react-native";
import { useRouter } from "expo-router";
import { COLORS, CROWD_CONFIG, API_BASE } from "../constants/theme";
import { cacheSearch, getCachedSearch, cacheStops, getCachedStops, staleLabel } from "../utils/offlineCache";

// ── Types ──────────────────────────────────────────────────────────────────
interface Stop {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface RouteResult {
  route_id: string;
  route_number: string;
  route_name: string;
  color: string;
  source_stop: Stop;
  destination_stop: Stop;
  stops_count: number;
  intermediate_stops: string[];
  eta_minutes: number;
  crowd_level: "LOW" | "MEDIUM" | "HIGH";
  crowd_label: string;
  // Phase 6 AI fields
  ai_score?: number;
  ai_rank?: number;
  recommendation?: string;
  predicted_eta_minutes?: number;
  crowd_prediction?: {
    crowd_level: string;
    crowd_label: string;
    confidence: number;
    source: string;
  };
}

// ── Sub-components ─────────────────────────────────────────────────────────

function StopPicker({
  label,
  icon,
  value,
  stops,
  onSelect,
  placeholder,
}: {
  label: string;
  icon: string;
  value: Stop | null;
  stops: Stop[];
  onSelect: (stop: Stop) => void;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      query.length < 1
        ? stops
        : stops.filter((s) =>
            s.name.toLowerCase().includes(query.toLowerCase())
          ),
    [query, stops]
  );

  return (
    <>
      <View style={styles.inputBlock}>
        <Text style={styles.inputLabel}>{label}</Text>
        <TouchableOpacity
          style={[styles.inputBtn, value && styles.inputBtnActive]}
          onPress={() => { setOpen(true); setQuery(""); }}
          activeOpacity={0.75}
        >
          <Text style={styles.inputIcon}>{icon}</Text>
          <Text
            style={[styles.inputText, !value && styles.inputPlaceholder]}
            numberOfLines={1}
          >
            {value ? value.name : placeholder}
          </Text>
          <Text style={styles.inputChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={open} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select {label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalSearch}
              placeholder="Search stop…"
              placeholderTextColor={COLORS.textMuted}
              value={query}
              onChangeText={setQuery}
              autoFocus
            />

            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.stopItem,
                    value?.id === item.id && styles.stopItemActive,
                  ]}
                  onPress={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.stopItemDot}>📍</Text>
                  <Text style={styles.stopItemName}>{item.name}</Text>
                  {value?.id === item.id && (
                    <Text style={styles.stopItemCheck}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => <View style={styles.stopSep} />}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

function RouteCard({
  route,
  onPress,
  index,
}: {
  route: RouteResult;
  onPress: () => void;
  index: number;
}) {
  const slideAnim = useRef(new Animated.Value(30)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        delay: index * 80,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 350,
        delay: index * 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim, index]);

  const crowd = CROWD_CONFIG[(route.crowd_prediction?.crowd_level ?? route.crowd_level) as keyof typeof CROWD_CONFIG] ?? CROWD_CONFIG.LOW;
  const etaDisplay = route.predicted_eta_minutes ?? route.eta_minutes;

  return (
    <Animated.View
      style={[
        { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
      ]}
    >
      <TouchableOpacity
        style={[styles.routeCard, { borderLeftColor: route.color }]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        {/* Header row */}
        <View style={styles.routeCardHeader}>
          <View style={[styles.routeNumBadge, { backgroundColor: route.color + "22", borderColor: route.color + "55" }]}>
            <Text style={[styles.routeNum, { color: route.color }]}>
              {route.route_number}
            </Text>
          </View>
          {/* AI rank badge */}
          {route.ai_rank !== undefined && (
            <View style={styles.aiRankBadge}>
              <Text style={styles.aiRankText}>🤖 #{route.ai_rank}</Text>
            </View>
          )}
          <View style={[styles.crowdBadge, { backgroundColor: crowd.bg }]}>
            <Text style={[styles.crowdText, { color: crowd.color }]}>
              {crowd.label}
            </Text>
          </View>
        </View>

        {/* AI recommendation tag */}
        {route.recommendation && (
          <Text style={styles.aiRecommendation}>{route.recommendation}</Text>
        )}

        {/* Route name */}
        <Text style={styles.routeName} numberOfLines={2}>
          {route.route_name}
        </Text>

        {/* Journey summary */}
        <View style={styles.journeyRow}>
          <View style={styles.journeyStop}>
            <View style={[styles.stopDot, { backgroundColor: "#10B981" }]} />
            <Text style={styles.journeyStopName} numberOfLines={1}>
              {route.source_stop.name}
            </Text>
          </View>
          <Text style={styles.journeyArrow}>→</Text>
          <View style={styles.journeyStop}>
            <View style={[styles.stopDot, { backgroundColor: "#EF4444" }]} />
            <Text style={styles.journeyStopName} numberOfLines={1}>
              {route.destination_stop.name}
            </Text>
          </View>
        </View>

        {/* Meta row */}
        <View style={styles.metaRow}>
          <MetaChip icon="🛑" label={`${route.stops_count} stops`} />
          <MetaChip icon="⏱" label={`~${etaDisplay} min`} color={COLORS.amber} />
          {route.crowd_prediction && (
            <MetaChip
              icon="📊"
              label={`${Math.round(route.crowd_prediction.confidence * 100)}% conf`}
              color={COLORS.cyan}
            />
          )}
          <View style={styles.viewBtn}>
            <Text style={styles.viewBtnText}>View route →</Text>
          </View>
        </View>

        {/* Stops preview */}
        <Text style={styles.stopsPreview} numberOfLines={1}>
          {route.intermediate_stops.join("  ·  ")}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

function MetaChip({
  icon,
  label,
  color,
}: {
  icon: string;
  label: string;
  color?: string;
}) {
  return (
    <View style={styles.chip}>
      <Text style={styles.chipIcon}>{icon}</Text>
      <Text style={[styles.chipText, color ? { color } : {}]}>{label}</Text>
    </View>
  );
}

import { KOLKATA_STOPS_LIST, searchLocalRoutes } from "../constants/kolkataData";
import { loadSavedApiBase } from "../constants/theme";

// ── Main Screen ────────────────────────────────────────────────────────────
export default function SearchScreen() {
  const router = useRouter();
  const [stops, setStops] = useState<Stop[]>(KOLKATA_STOPS_LIST);
  const [source, setSource] = useState<Stop | null>(null);
  const [destination, setDestination] = useState<Stop | null>(null);
  const [results,       setResults]       = useState<RouteResult[] | null>(null);
  const [error,         setError]         = useState<string | null>(null);
  const [isStale,       setIsStale]       = useState(false);
  const [staleCachedAt, setStaleCachedAt] = useState<number | undefined>(undefined);
  const [searching, setSearching] = useState(false);
  const [stopsLoading, setStopsLoading] = useState(false);

  // Quick-pick popular pairs
  const QUICK_PICKS = [
    { from: "Howrah Station", to: "Newtown Bus Stand" },
    { from: "Esplanade",      to: "Salt Lake Sector V" },
    { from: "Howrah Station", to: "NSCBI Airport" },
    { from: "Tollygunge",     to: "Newtown Bus Stand" },
  ];

  // ── Load stops for autocomplete (with offline fallback)
  useEffect(() => {
    (async () => {
      try {
        const baseUrl = await loadSavedApiBase();
        const res = await fetch(`${baseUrl}/api/stops?city=kolkata`, { signal: AbortSignal.timeout(3000) });
        if (res.ok) {
          const data = await res.json();
          if (data.stops && data.stops.length > 0) {
            setStops(data.stops);
            cacheStops(data.stops);
          }
        }
      } catch {
        // Silently use bundled Kolkata stops
      }
    })();
  }, []);

  // ── Search — AI ranked with local route fallback
  const handleSearch = useCallback(async () => {
    if (!source || !destination) return;
    setSearching(true);
    setError(null);
    setIsStale(false);
    setResults(null);
    try {
      const baseUrl = await loadSavedApiBase();
      const aiUrl = `${baseUrl}/api/ai/rank?source=${encodeURIComponent(source.name)}&destination=${encodeURIComponent(destination.name)}`;
      const res = await fetch(aiUrl, { signal: AbortSignal.timeout(3500) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Search failed");
      const fresh = data.routes ?? [];
      setResults(fresh);
      cacheSearch(source.name, destination.name, fresh);
    } catch {
      // Offline fallback: Use local route matching engine
      const localMatches = searchLocalRoutes(source.name, destination.name) as RouteResult[];
      if (localMatches && localMatches.length > 0) {
        setResults(localMatches);
        setIsStale(true);
      } else {
        // Try async offline cache
        const cached = await getCachedSearch(source.name, destination.name);
        if (cached && (cached.data as RouteResult[]).length > 0) {
          setResults(cached.data as RouteResult[]);
          setIsStale(true);
        } else {
          setResults([]);
        }
      }
    } finally {
      setSearching(false);
    }
  }, [source, destination]);

  const swapStops = useCallback(() => {
    setSource(destination);
    setDestination(source);
    setResults(null);
  }, [source, destination]);

  const applyQuickPick = useCallback(
    (from: string, to: string) => {
      const src = stops.find((s) => s.name === from) ?? null;
      const dst = stops.find((s) => s.name === to) ?? null;
      setSource(src);
      setDestination(dst);
      setResults(null);
    },
    [stops]
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Search Panel ────────────────────── */}
        <View style={styles.searchPanel}>
          <Text style={styles.panelTitle}>🔍 Find Your Route</Text>
          <Text style={styles.panelSub}>Kolkata Bus Network · {stops.length} stops</Text>

          <StopPicker
            label="From"
            icon="🟢"
            value={source}
            stops={stops}
            onSelect={setSource}
            placeholder="Select departure stop…"
          />

          {/* Swap button */}
          <TouchableOpacity style={styles.swapBtn} onPress={swapStops} activeOpacity={0.7}>
            <Text style={styles.swapIcon}>⇅</Text>
          </TouchableOpacity>

          <StopPicker
            label="To"
            icon="🔴"
            value={destination}
            stops={stops}
            onSelect={setDestination}
            placeholder="Select destination stop…"
          />

          <TouchableOpacity
            style={[
              styles.searchBtn,
              (!source || !destination) && styles.searchBtnDisabled,
            ]}
            onPress={handleSearch}
            disabled={!source || !destination || searching}
            activeOpacity={0.8}
          >
            {searching ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.searchBtnText}>Search Routes</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Quick Picks ─────────────────────── */}
        {!results && !searching && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⚡ Quick Picks</Text>
            <View style={styles.quickGrid}>
              {QUICK_PICKS.map((qp, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.quickCard}
                  onPress={() => applyQuickPick(qp.from, qp.to)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.quickFrom} numberOfLines={1}>{qp.from}</Text>
                  <Text style={styles.quickArrow}>→</Text>
                  <Text style={styles.quickTo} numberOfLines={1}>{qp.to}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* ── Error ───────────────────────────── */}
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
          </View>
        )}

        {/* ── Results ─────────────────────────── */}
        {results !== null && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              {results.length > 0
                ? `🚌 ${results.length} route${results.length === 1 ? "" : "s"} found`
                : "😕 No direct routes found"}
            </Text>

            {/* Offline cache staleness banner */}
            {isStale && (
              <View style={styles.staleBanner}>
                <Text style={styles.staleBannerText}>
                  📡 Showing cached results — no network connection
                </Text>
              </View>
            )}

            {results.length === 0 && (
              <View style={styles.noResults}>
                <Text style={styles.noResultsText}>
                  Try different stops or check the full route list.
                </Text>
                <TouchableOpacity
                  style={styles.allRoutesBtn}
                  onPress={() => router.push("/routes")}
                  activeOpacity={0.8}
                >
                  <Text style={styles.allRoutesBtnText}>Browse all routes →</Text>
                </TouchableOpacity>
              </View>
            )}

            {results.map((route, idx) => (
              <RouteCard
                key={route.route_id}
                route={route}
                index={idx}
                onPress={() =>
                  router.push({
                    pathname: "/route/[id]",
                    params: { id: route.route_id },
                  })
                }
              />
            ))}
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scroll: { paddingBottom: 40 },

  // Search panel
  searchPanel: {
    backgroundColor: COLORS.bgCard,
    margin: 16,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  panelTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: "800" },
  panelSub: { color: COLORS.textMuted, fontSize: 12, marginBottom: 12 },

  // Stop input
  inputBlock: { gap: 6, marginVertical: 4 },
  inputLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "600", letterSpacing: 0.5, textTransform: "uppercase" },
  inputBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bgInput,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  inputBtnActive: { borderColor: COLORS.blue + "88" },
  inputIcon: { fontSize: 16 },
  inputText: { flex: 1, color: COLORS.textPrimary, fontSize: 15, fontWeight: "500" },
  inputPlaceholder: { color: COLORS.textMuted, fontWeight: "400" },
  inputChevron: { color: COLORS.textMuted, fontSize: 20 },

  // Swap
  swapBtn: {
    alignSelf: "flex-end",
    marginRight: 8,
    backgroundColor: COLORS.bgMuted,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  swapIcon: { color: COLORS.blue, fontSize: 18, fontWeight: "bold" },

  // Search button
  searchBtn: {
    backgroundColor: COLORS.blue,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  searchBtnDisabled: { opacity: 0.4 },
  searchBtnText: { color: "#fff", fontWeight: "800", fontSize: 16 },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "#000000CC",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: COLORS.bgCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
    paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  modalTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: "700" },
  modalClose: { color: COLORS.textMuted, fontSize: 20, padding: 4 },
  modalSearch: {
    margin: 16,
    backgroundColor: COLORS.bgInput,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontSize: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  stopItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
  },
  stopItemActive: { backgroundColor: COLORS.blue + "15" },
  stopItemDot: { fontSize: 14 },
  stopItemName: { flex: 1, color: COLORS.textPrimary, fontSize: 15 },
  stopItemCheck: { color: COLORS.green, fontSize: 16, fontWeight: "700" },
  stopSep: { height: 1, backgroundColor: COLORS.border, marginLeft: 46 },

  // Section
  section: { paddingHorizontal: 16, gap: 12 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: "700", marginBottom: 4 },

  // Quick picks
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexShrink: 1,
  },
  quickFrom: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "600", maxWidth: 90 },
  quickArrow: { color: COLORS.textMuted, fontSize: 12 },
  quickTo: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "600", maxWidth: 90 },

  // Error
  errorBox: {
    margin: 16,
    backgroundColor: "#2d0a0a",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.red + "55",
  },
  errorText: { color: COLORS.red, fontSize: 14 },

  // Route card
  routeCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    gap: 10,
  },
  routeCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  routeNumBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  routeNum: { fontSize: 15, fontWeight: "900", letterSpacing: 0.5 },
  crowdBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  aiRankBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, backgroundColor: "#1e1b4b", borderWidth: 1, borderColor: "#6366F133" },
  aiRankText: { color: "#818CF8", fontSize: 11, fontWeight: "700" },
  aiRecommendation: { color: COLORS.green, fontSize: 12, fontWeight: "700", marginBottom: 2 },
  crowdText: { fontSize: 12, fontWeight: "700" },
  routeName: { color: COLORS.textPrimary, fontSize: 15, fontWeight: "700", lineHeight: 22 },

  // Journey row
  journeyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.bgMuted,
    borderRadius: 10,
    padding: 10,
  },
  journeyStop: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  stopDot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  journeyStopName: { color: COLORS.textSecondary, fontSize: 12, flex: 1 },
  journeyArrow: { color: COLORS.textMuted, fontSize: 14 },

  // Meta row
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chip: {
    flexDirection: "row",
    gap: 4,
    alignItems: "center",
    backgroundColor: COLORS.bgMuted,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipIcon: { fontSize: 11 },
  chipText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "600" },
  viewBtn: { marginLeft: "auto", paddingHorizontal: 12, paddingVertical: 5, backgroundColor: COLORS.blue + "22", borderRadius: 8 },
  viewBtnText: { color: COLORS.blue, fontSize: 12, fontWeight: "700" },

  // Stops preview
  stopsPreview: { color: COLORS.textMuted, fontSize: 11, lineHeight: 18 },

  // No results
  staleBanner:     { backgroundColor: COLORS.amber + "18", borderRadius: 10, borderWidth: 1, borderColor: COLORS.amber + "44", padding: 10, marginBottom: 10 },
  staleBannerText: { color: COLORS.amber, fontSize: 13, fontWeight: "600" },
  noResults: { alignItems: "center", gap: 12, paddingVertical: 20 },
  noResultsText: { color: COLORS.textSecondary, textAlign: "center", fontSize: 14 },
  allRoutesBtn: { backgroundColor: COLORS.blue + "22", borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  allRoutesBtnText: { color: COLORS.blue, fontWeight: "700" },
});
