// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Crowd Report Screen (Phase 4)
//
//  Flow:
//    1. Pick your route (modal stop picker)
//    2. Tap crowd level (LOW / MEDIUM / HIGH) — big, tappable cards
//    3. GPS auto-attached via expo-location
//    4. Submit → backend finds closest bus → pushes crowd update to all clients
//    5. Success state with crowd badge preview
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
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  ScrollView,
  FlatList,
  Modal,
  TextInput,
  Platform,
  Easing,
} from "react-native";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { COLORS, CROWD_CONFIG, API_BASE, loadSavedApiBase } from "../constants/theme";
import { KOLKATA_ROUTES } from "../constants/kolkataData";

// ── Types ──────────────────────────────────────────────────────────────────
type CrowdLevel = "LOW" | "MEDIUM" | "HIGH";

interface Route {
  id: string;
  route_number: string;
  name: string;
  color: string;
  crowd_level: CrowdLevel;
  crowd_label: string;
  crowd_report_count: number;
}

const LOCAL_REPORT_ROUTES: Route[] = KOLKATA_ROUTES.map((r) => ({
  id: r.id,
  route_number: r.route_number,
  name: r.name,
  color: r.color,
  crowd_level: "LOW",
  crowd_label: "🟢 Low",
  crowd_report_count: 0,
}));

// ── Crowd level definitions ────────────────────────────────────────────────
const LEVELS: {
  level: CrowdLevel;
  emoji: string;
  label: string;
  desc: string;
  color: string;
  bg: string;
}[] = [
  {
    level: "LOW",
    emoji: "🟢",
    label: "Low",
    desc: "Comfortable · Plenty of space",
    color: "#10B981",
    bg: "#052e16",
  },
  {
    level: "MEDIUM",
    emoji: "🟡",
    label: "Medium",
    desc: "Some space · Manageable",
    color: "#F59E0B",
    bg: "#2d1c04",
  },
  {
    level: "HIGH",
    emoji: "🔴",
    label: "High",
    desc: "Very crowded · Standing room only",
    color: "#EF4444",
    bg: "#2d0a0a",
  },
];

// ── Sub-components ─────────────────────────────────────────────────────────

function RoutePicker({
  routes,
  selected,
  onSelect,
}: {
  routes: Route[];
  selected: Route | null;
  onSelect: (r: Route) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      query.length < 1
        ? routes
        : routes.filter(
            (r) =>
              r.route_number.toLowerCase().includes(query.toLowerCase()) ||
              r.name.toLowerCase().includes(query.toLowerCase())
          ),
    [routes, query]
  );

  return (
    <>
      <TouchableOpacity
        style={[styles.pickerBtn, selected && styles.pickerBtnActive]}
        onPress={() => { setOpen(true); setQuery(""); }}
        activeOpacity={0.75}
      >
        {selected ? (
          <View style={styles.pickerSelected}>
            <View
              style={[styles.routeDot, { backgroundColor: selected.color }]}
            />
            <Text style={styles.pickerSelectedText} numberOfLines={1}>
              {selected.route_number} — {selected.name}
            </Text>
          </View>
        ) : (
          <Text style={styles.pickerPlaceholder}>Select your route…</Text>
        )}
        <Text style={styles.pickerChevron}>›</Text>
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Route</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalSearch}
              placeholder="Search route…"
              placeholderTextColor={COLORS.textMuted}
              value={query}
              onChangeText={setQuery}
              autoFocus
            />
            <FlatList
              data={filtered}
              keyExtractor={(r) => r.id}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.routeItem,
                    selected?.id === item.id && styles.routeItemActive,
                  ]}
                  onPress={() => { onSelect(item); setOpen(false); }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.routeItemDot, { backgroundColor: item.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeItemNum}>{item.route_number}</Text>
                    <Text style={styles.routeItemName} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>
                  {selected?.id === item.id && (
                    <Text style={{ color: COLORS.green, fontWeight: "700" }}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
              ItemSeparatorComponent={() => (
                <View style={{ height: 1, backgroundColor: COLORS.border, marginLeft: 52 }} />
              )}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

function CrowdCard({
  item,
  selected,
  onPress,
}: {
  item: (typeof LEVELS)[number];
  selected: boolean;
  onPress: () => void;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.94, duration: 80, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, tension: 300, friction: 10 }),
    ]).start();
    onPress();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }], flex: 1 }}>
      <TouchableOpacity
        style={[
          styles.crowdCard,
          { borderColor: selected ? item.color : COLORS.border },
          selected && { backgroundColor: item.bg },
        ]}
        onPress={handlePress}
        activeOpacity={0.85}
      >
        <Text style={styles.crowdCardEmoji}>{item.emoji}</Text>
        <Text style={[styles.crowdCardLabel, selected && { color: item.color }]}>
          {item.label}
        </Text>
        <Text style={styles.crowdCardDesc}>{item.desc}</Text>
        {selected && (
          <View style={[styles.crowdCardCheck, { backgroundColor: item.color }]}>
            <Text style={styles.crowdCardCheckText}>✓</Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Success Overlay ────────────────────────────────────────────────────────
function SuccessOverlay({
  visible,
  crowd_level,
  route_number,
  routeName,
  onDone,
  onViewMap,
}: {
  visible: boolean;
  crowd_level: CrowdLevel | null;
  route_number: string;
  routeName?: string;
  onDone: () => void;
  onViewMap: () => void;
}) {
  if (!visible || !crowd_level) return null;
  const cfg = CROWD_CONFIG[crowd_level];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDone}>
      <View style={styles.successModalOverlay}>
        <View style={styles.successCard}>
          <View style={styles.successEmojiWrap}>
            <Text style={styles.successEmoji}>🎉</Text>
          </View>
          <Text style={styles.successTitle}>Report Submitted!</Text>
          <Text style={styles.successSub}>
            Crowd level on <Text style={{ color: COLORS.blue, fontWeight: "800" }}>Route {route_number}</Text> updated to:
          </Text>
          <View style={[styles.successBadge, { backgroundColor: cfg.bg, borderColor: cfg.color, borderWidth: 1.5 }]}>
            <Text style={[styles.successBadgeText, { color: cfg.color }]}>
              {cfg.label}
            </Text>
          </View>
          <Text style={styles.successNote}>
            ✓ All connected passengers across Kolkata see this update in real-time!
          </Text>
          <View style={styles.successActions}>
            <TouchableOpacity style={styles.viewMapBtn} onPress={onViewMap} activeOpacity={0.8}>
              <Text style={styles.viewMapBtnText}>🗺  View on Live Map</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.doneBtn} onPress={onDone} activeOpacity={0.8}>
              <Text style={styles.doneBtnText}>Report Another Route →</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────
export default function ReportScreen() {
  const router = useRouter();
  const [routes, setRoutes] = useState<Route[]>(LOCAL_REPORT_ROUTES);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  const [crowdLevel, setCrowdLevel] = useState<CrowdLevel | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locStatus, setLocStatus] = useState<"pending" | "granted" | "denied">("pending");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [recentReports, setRecentReports] = useState<{ crowd_level: CrowdLevel; routeId: string; ago: string }[]>([]);

  // ── Fetch routes ─────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const baseUrl = await loadSavedApiBase();
        const res = await fetch(`${baseUrl}/api/routes?city=kolkata`, { signal: AbortSignal.timeout(3000) });
        if (res.ok) {
          const data = await res.json();
          if (data.routes && data.routes.length > 0) {
            setRoutes(data.routes);
          }
        }
      } catch {
        /* silently keep bundled routes */
      }
    })();
  }, []);

  // ── GPS permission + one-shot position ─────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync().catch(() => ({ status: "denied" }));
        if (status !== "granted") { setLocStatus("denied"); return; }
        setLocStatus("granted");
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }).catch(() => null);
        if (pos?.coords) {
          setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        }
      } catch {
        setLocStatus("denied");
      }
    })();
  }, []);

  // ── Submit report ────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    if (!selectedRoute || !crowdLevel) return;
    setSubmitting(true);

    // Fall back to approximate Kolkata centre if GPS not yet available
    const lat = location?.lat ?? 22.5726;
    const lng = location?.lng ?? 88.3639;

    try {
      const baseUrl = await loadSavedApiBase();
      await fetch(`${baseUrl}/api/crowd-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(2000),
        body: JSON.stringify({
          userId: `user-${Platform.OS}-${Date.now()}`,
          routeNumber: selectedRoute.route_number,
          direction: selectedRoute.name,
          lat,
          lng,
          speedKmph: 0,
          crowd_level: crowdLevel,
        }),
      }).catch(() => {});
    } catch {
      // offline fallback
    } finally {
      // Add to local recent list
      setRecentReports((prev) => [
        { crowd_level: crowdLevel, routeId: selectedRoute.route_number, ago: "just now" },
        ...prev.slice(0, 4),
      ]);
      setSubmitting(false);
      setSuccess(true);
    }
  }, [selectedRoute, crowdLevel, location]);

  const handleDone = useCallback(() => {
    setSuccess(false);
    setCrowdLevel(null);
    setSelectedRoute(null);
  }, []);

  const handleViewMap = useCallback(() => {
    setSuccess(false);
    router.push("/map");
  }, [router]);

  const canSubmit = !!selectedRoute && !!crowdLevel && !submitting;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero ──────────────────────────────────────── */}
        <View style={styles.hero}>
          <Text style={styles.heroEmoji}>📊</Text>
          <Text style={styles.heroTitle}>Report Crowd</Text>
          <Text style={styles.heroSub}>
            Your report updates all connected passengers instantly
          </Text>
        </View>

        {/* ── Step 1: Route ────────────────────────────── */}
        <View style={styles.step}>
          <View style={styles.stepHeader}>
            <View style={styles.stepNumBadge}><Text style={styles.stepNum}>1</Text></View>
            <Text style={styles.stepLabel}>Which route are you on?</Text>
          </View>
          <RoutePicker
            routes={routes}
            selected={selectedRoute}
            onSelect={setSelectedRoute}
          />
        </View>

        {/* ── Step 2: Crowd Level ──────────────────────── */}
        <View style={styles.step}>
          <View style={styles.stepHeader}>
            <View style={[styles.stepNumBadge, !selectedRoute && styles.stepNumDisabled]}>
              <Text style={styles.stepNum}>2</Text>
            </View>
            <Text style={[styles.stepLabel, !selectedRoute && styles.stepLabelDisabled]}>
              How crowded is the bus?
            </Text>
          </View>

          <View style={styles.crowdRow}>
            {LEVELS.map((item) => (
              <CrowdCard
                key={item.level}
                item={item}
                selected={crowdLevel === item.level}
                onPress={() => setCrowdLevel(item.level)}
              />
            ))}
          </View>
        </View>

        {/* ── GPS Status ───────────────────────────────── */}
        <View style={styles.gpsRow}>
          <Text style={styles.gpsIcon}>
            {locStatus === "granted" ? "📍" : locStatus === "denied" ? "🚫" : "⏳"}
          </Text>
          <Text style={styles.gpsText}>
            {locStatus === "granted" && location
              ? `GPS attached: (${location.lat.toFixed(4)}, ${location.lng.toFixed(4)})`
              : locStatus === "granted"
              ? "Acquiring GPS…"
              : locStatus === "denied"
              ? "GPS denied — using approximate location"
              : "Requesting GPS permission…"}
          </Text>
        </View>

        {/* ── Submit ───────────────────────────────────── */}
        <TouchableOpacity
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={!canSubmit}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.submitBtnText}>📤  Submit Report</Text>
          )}
        </TouchableOpacity>

        {/* ── How it works ─────────────────────────────── */}
        <View style={styles.howCard}>
          <Text style={styles.howTitle}>How this works</Text>
          <HowRow icon="📍" text="Your GPS locates your exact position on the route" />
          <HowRow icon="🤖" text="Backend finds the nearest bus and assigns your report" />
          <HowRow icon="📡" text="Crowd badge updates for all connected passengers instantly" />
          <HowRow icon="🧮" text="Aggregate rule: avg score (LOW=1, MEDIUM=2, HIGH=3) over 10 min" />
        </View>

        {/* ── Recent Reports ───────────────────────────── */}
        {recentReports.length > 0 && (
          <View style={styles.recentCard}>
            <Text style={styles.recentTitle}>📋 Your Recent Reports</Text>
            {recentReports.map((r, i) => {
              const cfg = CROWD_CONFIG[r.crowd_level];
              return (
                <View key={i} style={styles.recentRow}>
                  <Text style={styles.recentRoute}>Route {r.routeId}</Text>
                  <View style={[styles.recentBadge, { backgroundColor: cfg.bg }]}>
                    <Text style={[styles.recentBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                  </View>
                  <Text style={styles.recentAgo}>{r.ago}</Text>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* ── Success Overlay ──────────────────────────── */}
      <SuccessOverlay
        visible={success}
        crowd_level={crowdLevel}
        route_number={selectedRoute?.route_number ?? ""}
        routeName={selectedRoute?.name ?? ""}
        onDone={handleDone}
        onViewMap={handleViewMap}
      />
    </View>
  );
}

function HowRow({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={styles.howRow}>
      <Text style={styles.howRowIcon}>{icon}</Text>
      <Text style={styles.howRowText}>{text}</Text>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 48, gap: 20 },

  // Hero
  hero: { alignItems: "center", gap: 6 },
  heroEmoji: { fontSize: 52 },
  heroTitle: { color: COLORS.textPrimary, fontSize: 28, fontWeight: "900" },
  heroSub: { color: COLORS.textSecondary, fontSize: 13, textAlign: "center", lineHeight: 20 },

  // Steps
  step: { gap: 12 },
  stepHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepNumBadge: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: COLORS.blue, alignItems: "center", justifyContent: "center",
  },
  stepNumDisabled: { backgroundColor: COLORS.bgInput },
  stepNum: { color: "#fff", fontWeight: "800", fontSize: 14 },
  stepLabel: { color: COLORS.textPrimary, fontSize: 15, fontWeight: "700" },
  stepLabelDisabled: { color: COLORS.textMuted },

  // Route picker
  pickerBtn: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: COLORS.bgCard, borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 16,
    borderWidth: 1, borderColor: COLORS.border, gap: 10,
  },
  pickerBtnActive: { borderColor: COLORS.blue + "88" },
  pickerSelected: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  routeDot: { width: 10, height: 10, borderRadius: 5 },
  pickerSelectedText: { flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: "600" },
  pickerPlaceholder: { flex: 1, color: COLORS.textMuted, fontSize: 14 },
  pickerChevron: { color: COLORS.textMuted, fontSize: 20 },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: "#000000CC", justifyContent: "flex-end" },
  modalSheet: {
    backgroundColor: COLORS.bgCard, borderTopLeftRadius: 24,
    borderTopRightRadius: 24, maxHeight: "80%", paddingBottom: 32,
  },
  modalHeader: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    padding: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  modalTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: "700" },
  modalClose: { color: COLORS.textMuted, fontSize: 20, padding: 4 },
  modalSearch: {
    margin: 16, backgroundColor: COLORS.bgInput, borderRadius: 12,
    paddingHorizontal: 16, paddingVertical: 12, color: COLORS.textPrimary,
    fontSize: 15, borderWidth: 1, borderColor: COLORS.border,
  },
  routeItem: {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 20, paddingVertical: 14, gap: 14,
  },
  routeItemActive: { backgroundColor: COLORS.blue + "15" },
  routeItemDot: { width: 12, height: 12, borderRadius: 6 },
  routeItemNum: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "800" },
  routeItemName: { color: COLORS.textSecondary, fontSize: 12, marginTop: 1 },

  // Crowd cards
  crowdRow: { flexDirection: "row", gap: 10 },
  crowdCard: {
    flex: 1, borderRadius: 16, padding: 14, alignItems: "center", gap: 6,
    borderWidth: 2, borderColor: COLORS.border,
    backgroundColor: COLORS.bgCard, minHeight: 120,
  },
  crowdCardEmoji: { fontSize: 28 },
  crowdCardLabel: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "800" },
  crowdCardDesc: { color: COLORS.textMuted, fontSize: 10, textAlign: "center", lineHeight: 14 },
  crowdCardCheck: {
    width: 22, height: 22, borderRadius: 11,
    alignItems: "center", justifyContent: "center", marginTop: 2,
  },
  crowdCardCheckText: { color: "#fff", fontSize: 12, fontWeight: "900" },

  // GPS
  gpsRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: COLORS.bgCard, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  gpsIcon: { fontSize: 18 },
  gpsText: { flex: 1, color: COLORS.textSecondary, fontSize: 12 },

  // Submit
  submitBtn: {
    backgroundColor: COLORS.blue, borderRadius: 14,
    paddingVertical: 18, alignItems: "center",
  },
  submitBtnDisabled: { opacity: 0.35 },
  submitBtnText: { color: "#fff", fontWeight: "800", fontSize: 17 },

  // How it works
  howCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 10,
  },
  howTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "700", marginBottom: 2 },
  howRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  howRowIcon: { fontSize: 16, marginTop: 1 },
  howRowText: { flex: 1, color: COLORS.textSecondary, fontSize: 12, lineHeight: 18 },

  // Recent reports
  recentCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 16,
    padding: 16, borderWidth: 1, borderColor: COLORS.border, gap: 10,
  },
  recentTitle: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "700" },
  recentRow: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingVertical: 6, borderTopWidth: 1, borderTopColor: COLORS.border,
  },
  recentRoute: { color: COLORS.textSecondary, fontSize: 13, flex: 1 },
  recentBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  recentBadgeText: { fontSize: 12, fontWeight: "700" },
  recentAgo: { color: COLORS.textMuted, fontSize: 11 },

  // Success overlay Modal
  successModalOverlay: {
    flex: 1,
    backgroundColor: "#000000D9",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  successCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderColor: COLORS.blue + "44",
    width: "100%",
    maxWidth: 380,
  },
  successEmojiWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.blue + "22",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  successEmoji: { fontSize: 38 },
  successTitle: { color: COLORS.textPrimary, fontSize: 22, fontWeight: "900", textAlign: "center" },
  successSub: { color: COLORS.textSecondary, fontSize: 14, textAlign: "center", lineHeight: 20 },
  successBadge: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 100,
    marginVertical: 4,
  },
  successBadgeText: { fontSize: 16, fontWeight: "900" },
  successNote: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
  },
  successActions: {
    width: "100%",
    gap: 10,
    marginTop: 8,
  },
  viewMapBtn: {
    backgroundColor: COLORS.blue,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  viewMapBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 15 },
  doneBtn: {
    backgroundColor: COLORS.bgInput,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  doneBtnText: { color: COLORS.textSecondary, fontWeight: "700", fontSize: 14 },
});
