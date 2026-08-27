// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Track My Trip Screen  (Phase 7)
//
//  The centrepiece of Phase 7. Combines:
//    • Live Socket.IO bus positions (real-time)
//    • AI ETA prediction (/api/ai/predict-eta)
//    • Expo local notifications (approaching stop alerts)
//    • Offline cache fallback
//
//  Flow:
//    1. User picks a route + their destination stop
//    2. Screen connects to Socket.IO and watches the nearest bus on that route
//    3. When bus is N stops away, fires a local notification
//    4. Visual progress bar shows the bus moving toward the destination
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
  Modal,
  FlatList,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import { io, Socket } from "socket.io-client";
import { COLORS, CROWD_CONFIG, API_BASE, loadSavedApiBase } from "../constants/theme";
import { KOLKATA_ROUTES } from "../constants/kolkataData";
import {
  requestNotificationPermission,
  scheduleStopAlert,
  scheduleBoardingReminder,
  cancelAlert,
  sendCrowdSpikeAlert,
} from "../utils/notifications";

// ── Types ──────────────────────────────────────────────────────────────────

interface Route {
  id: string;
  route_number: string;
  name: string;
  color: string;
}

const LOCAL_TRACK_ROUTES: Route[] = KOLKATA_ROUTES.map((r) => ({
  id: r.id,
  route_number: r.route_number,
  name: r.name,
  color: r.color,
}));

interface Stop {
  id: string;
  name: string;
  sequence: number;
}

interface BusLive {
  busId: string;
  routeId: string;
  routeNumber: string;
  lat: number;
  lng: number;
  currentStop: string;
  nextStop: string;
  stopIdx: number;
  etaNextStopMin: number;
  crowd_level: string;
  crowd_label: string;
}

interface EtaPrediction {
  stopName: string;
  etaMinutes: number;
}

// ── Shared UI ──────────────────────────────────────────────────────────────

function PulsingDot({ color }: { color: string }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.6, duration: 800, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1,   duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [pulse]);
  return (
    <View style={{ width: 12, height: 12, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color, transform: [{ scale: pulse }] }} />
    </View>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────

export default function TrackScreen() {
  const router = useRouter();

  // ── State ────────────────────────────────────────────────────────────────
  const [routes, setRoutes] = useState<Route[]>(LOCAL_TRACK_ROUTES);
  const [selectedRoute, setSelectedRoute] = useState<Route | null>(null);
  const [stops, setStops] = useState<Stop[]>([]);
  const [destStop, setDestStop] = useState<Stop | null>(null);
  const [tracking, setTracking] = useState(false);
  const [liveBus, setLiveBus] = useState<BusLive | null>(null);
  const [etaPredictions, setEtaPredictions] = useState<EtaPrediction[]>([]);
  const [alertId, setAlertId]   = useState<string | null>(null);
  const [boardId, setBoardId]   = useState<string | null>(null);
  const [notifGranted, setNotifGranted] = useState(false);
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [stopModalOpen, setStopModalOpen]   = useState(false);
  const [statusMsg, setStatusMsg] = useState("Select a route to start tracking");
  const [prevCrowd, setPrevCrowd] = useState<string | null>(null);

  // Animations
  const trackBtnScale = useRef(new Animated.Value(1)).current;
  const statusAnim    = useRef(new Animated.Value(0)).current;

  const socketRef = useRef<Socket | null>(null);

  // ── Init ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    requestNotificationPermission().then(setNotifGranted);
    fetchRoutes();
  }, []);

  async function fetchRoutes() {
    try {
      const baseUrl = await loadSavedApiBase();
      const res = await fetch(`${baseUrl}/api/routes?city=kolkata`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          setRoutes(data.routes);
        }
      }
    } catch { /* silently keep bundled routes */ }
  }

  async function fetchStops(routeId: string) {
    try {
      const baseUrl = await loadSavedApiBase();
      const res = await fetch(`${baseUrl}/api/routes/${routeId}`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const data = await res.json();
        if (data.route?.stops && data.route.stops.length > 0) {
          setStops(data.route.stops);
          return;
        }
      }
    } catch {}
    // Fallback: local route stops
    const local = KOLKATA_ROUTES.find((r) => r.id === routeId);
    if (local) {
      setStops(local.stops.map((s) => ({ id: s.id, name: s.name, sequence: s.sequence })));
    }
  }

  // ── Route selection ───────────────────────────────────────────────────────
  const selectRoute = useCallback((route: Route) => {
    setSelectedRoute(route);
    setDestStop(null);
    const local = KOLKATA_ROUTES.find((r) => r.id === route.id);
    if (local) {
      setStops(local.stops.map((s) => ({ id: s.id, name: s.name, sequence: s.sequence })));
    } else {
      setStops([]);
    }
    setRouteModalOpen(false);
    fetchStops(route.id);
  }, []);

  // ── AI ETA fetch ──────────────────────────────────────────────────────────
  const fetchETA = useCallback(async (routeId: string) => {
    try {
      const baseUrl = await loadSavedApiBase();
      const res = await fetch(`${baseUrl}/api/ai/predict-eta?routeId=${routeId}`, { signal: AbortSignal.timeout(3000) });
      const data = await res.json();
      setEtaPredictions(data.eta_to_stops ?? []);
    } catch { /* keep last known */ }
  }, []);

  // ── Start tracking ────────────────────────────────────────────────────────
  const startTracking = useCallback(async () => {
    if (!selectedRoute || !destStop) return;

    Animated.sequence([
      Animated.timing(trackBtnScale, { toValue: 0.92, duration: 100, useNativeDriver: true }),
      Animated.timing(trackBtnScale, { toValue: 1,    duration: 200, useNativeDriver: true }),
    ]).start();

    setTracking(true);
    setStatusMsg(`🔍 Looking for a ${selectedRoute.route_number} bus…`);

    // Fetch initial ETA
    fetchETA(selectedRoute.id);

    // Initial fallback live bus simulation if offline
    setLiveBus({
      busId: `BUS_${selectedRoute.id}_01`,
      routeId: selectedRoute.id,
      routeNumber: selectedRoute.route_number,
      lat: 22.5726,
      lng: 88.3639,
      currentStop: stops[0]?.name ?? "Origin",
      nextStop: destStop.name,
      stopIdx: Math.max(1, destStop.sequence - 2),
      etaNextStopMin: 3,
      crowd_level: "LOW",
      crowd_label: "🟢 Low",
    });

    const baseUrl = await loadSavedApiBase();
    // Connect to Socket.IO
    const socket = io(baseUrl, { transports: ["websocket"], timeout: 4000 });
    socketRef.current = socket;

    socket.on("live:update", (payload: { buses: BusLive[] }) => {
      const routeBuses = payload.buses.filter(
        (b) => b.routeId === selectedRoute.id.toUpperCase()
      );
      if (!routeBuses.length) return;

      // Find the nearest bus (closest stop index to destination)
      const dest = destStop;
      const nearest = routeBuses.reduce((best, b) => {
        const distToDest = (dest.sequence - b.stopIdx);
        const bestDist   = (dest.sequence - best.stopIdx);
        return distToDest > 0 && distToDest < bestDist ? b : best;
      }, routeBuses[0]);

      setLiveBus(nearest);

      const stopsAway = Math.max(0, dest.sequence - nearest.stopIdx);
      const etaToDestMin = stopsAway * (nearest.etaNextStopMin || 2);

      // Status message
      if (stopsAway === 0) {
        setStatusMsg(`✅ Bus is AT ${dest.name}! Board now!`);
      } else if (stopsAway === 1) {
        setStatusMsg(`🚨 1 stop away — walk to ${dest.name} NOW!`);
      } else if (stopsAway <= 3) {
        setStatusMsg(`⚡ ${stopsAway} stops away — ~${etaToDestMin} min. Get ready!`);
      } else {
        setStatusMsg(`🕐 ${stopsAway} stops away — ~${etaToDestMin} min until ${dest.name}`);
      }

      // Notification logic
      if (notifGranted) {
        // Alert when 3 stops away (schedule once)
        if (stopsAway === 3 && !alertId) {
          scheduleStopAlert(nearest.routeNumber, dest.name, etaToDestMin).then((id) => {
            if (id) setAlertId(id);
          });
        }
        // Boarding reminder when 1 stop away
        if (stopsAway === 1 && !boardId) {
          scheduleBoardingReminder(nearest.routeNumber, dest.name, 2).then((id) => {
            if (id) setBoardId(id);
          });
        }
        // Crowd spike notification
        if (nearest.crowd_level === "HIGH" && prevCrowd !== "HIGH") {
          sendCrowdSpikeAlert(nearest.routeNumber, "HIGH");
        }
        setPrevCrowd(nearest.crowd_level);
      }
    });
  }, [selectedRoute, destStop, notifGranted, alertId, boardId, prevCrowd, fetchETA, trackBtnScale]);

  // ── Stop tracking ─────────────────────────────────────────────────────────
  const stopTracking = useCallback(() => {
    socketRef.current?.disconnect();
    socketRef.current = null;
    setTracking(false);
    setLiveBus(null);
    setStatusMsg("Select a route to start tracking");
    if (alertId) { cancelAlert(alertId); setAlertId(null); }
    if (boardId) { cancelAlert(boardId); setBoardId(null); }
    setPrevCrowd(null);
  }, [alertId, boardId]);

  // Cleanup on unmount
  useEffect(() => () => { socketRef.current?.disconnect(); }, []);

  // ── Derived values ─────────────────────────────────────────────────────────
  const destEta = destStop
    ? etaPredictions.find((e) => e.stopName === destStop.name)
    : null;

  const stopsAway = liveBus && destStop
    ? Math.max(0, destStop.sequence - liveBus.stopIdx)
    : null;

  const busColor = liveBus
    ? (CROWD_CONFIG[liveBus.crowd_level as keyof typeof CROWD_CONFIG]?.color ?? COLORS.blue)
    : COLORS.blue;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

      {/* ── Notification permission banner ── */}
      {!notifGranted && (
        <TouchableOpacity
          style={styles.permBanner}
          onPress={() => requestNotificationPermission().then(setNotifGranted)}
          activeOpacity={0.8}
        >
          <Text style={styles.permBannerText}>
            🔔 Enable notifications to get stop alerts →
          </Text>
        </TouchableOpacity>
      )}

      {/* ── Route picker ── */}
      <Text style={styles.sectionLabel}>1. Choose Route</Text>
      <TouchableOpacity
        style={[styles.picker, selectedRoute && { borderColor: selectedRoute.color + "88" }]}
        onPress={() => !tracking && setRouteModalOpen(true)}
        activeOpacity={0.8}
      >
        {selectedRoute ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={[styles.routeDot, { backgroundColor: selectedRoute.color }]} />
            <View>
              <Text style={styles.pickerValue}>{selectedRoute.route_number}</Text>
              <Text style={styles.pickerSub} numberOfLines={1}>{selectedRoute.name}</Text>
            </View>
          </View>
        ) : (
          <Text style={styles.pickerPlaceholder}>Tap to pick a route…</Text>
        )}
        {!tracking && <Text style={styles.chevron}>›</Text>}
      </TouchableOpacity>

      {/* ── Destination stop picker ── */}
      <Text style={styles.sectionLabel}>2. Your Stop</Text>
      <TouchableOpacity
        style={[styles.picker, destStop && { borderColor: COLORS.green + "88" }]}
        onPress={() => !tracking && selectedRoute && setStopModalOpen(true)}
        activeOpacity={0.8}
        disabled={!selectedRoute}
      >
        {destStop ? (
          <View>
            <Text style={styles.pickerValue}>📍 {destStop.name}</Text>
            <Text style={styles.pickerSub}>Stop #{destStop.sequence}</Text>
          </View>
        ) : (
          <Text style={[styles.pickerPlaceholder, !selectedRoute && { opacity: 0.4 }]}>
            {selectedRoute ? "Tap to pick your stop…" : "Pick a route first"}
          </Text>
        )}
        {!tracking && selectedRoute && <Text style={styles.chevron}>›</Text>}
      </TouchableOpacity>

      {/* ── Track button ── */}
      <Animated.View style={{ transform: [{ scale: trackBtnScale }] }}>
        {tracking ? (
          <TouchableOpacity style={[styles.trackBtn, styles.trackBtnStop]} onPress={stopTracking} activeOpacity={0.85}>
            <Text style={styles.trackBtnText}>⏹ Stop Tracking</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.trackBtn, (!selectedRoute || !destStop) && styles.trackBtnDisabled]}
            onPress={startTracking}
            disabled={!selectedRoute || !destStop}
            activeOpacity={0.85}
          >
            <Text style={styles.trackBtnText}>🚀 Start Tracking</Text>
          </TouchableOpacity>
        )}
      </Animated.View>

      {/* ── Status card ── */}
      {tracking && (
        <View style={styles.statusCard}>
          {liveBus && <PulsingDot color={busColor} />}
          <Text style={styles.statusText}>{statusMsg}</Text>
        </View>
      )}

      {/* ── Live bus card ── */}
      {tracking && liveBus && (
        <View style={[styles.busCard, { borderLeftColor: busColor }]}>
          <View style={styles.busCardHeader}>
            <Text style={styles.busCardRoute}>🚌 Route {liveBus.routeNumber}</Text>
            <View style={[styles.crowdPill, { backgroundColor: busColor + "22" }]}>
              <Text style={[styles.crowdPillText, { color: busColor }]}>
                {liveBus.crowd_label}
              </Text>
            </View>
          </View>
          <Text style={styles.busCardAt}>At: {liveBus.currentStop}</Text>
          <Text style={styles.busCardNext}>Next: {liveBus.nextStop} · ~{liveBus.etaNextStopMin} min</Text>

          {stopsAway !== null && (
            <View style={styles.stopsAwayRow}>
              <Text style={styles.stopsAwayNum}>{stopsAway}</Text>
              <Text style={styles.stopsAwayLabel}>stops from {destStop?.name}</Text>
            </View>
          )}

          {destEta && (
            <View style={styles.etaRow}>
              <Text style={styles.etaLabel}>AI ETA to {destStop?.name}:</Text>
              <Text style={styles.etaValue}>~{destEta.etaMinutes} min</Text>
            </View>
          )}
        </View>
      )}

      {/* ── Notification status ── */}
      {tracking && notifGranted && (
        <View style={styles.notifStatus}>
          <Text style={styles.notifStatusText}>
            🔔 Alerts active — you'll be notified when the bus is 3 stops away and at boarding time
          </Text>
        </View>
      )}

      {/* ── AI ETA table ── */}
      {tracking && etaPredictions.length > 0 && (
        <View style={styles.etaTable}>
          <Text style={styles.etaTableTitle}>📊 AI ETA to upcoming stops</Text>
          {etaPredictions.slice(0, 6).map((e, i) => (
            <View
              key={i}
              style={[styles.etaRow, e.stopName === destStop?.name && styles.etaRowHighlight]}
            >
              <Text style={styles.etaStopName} numberOfLines={1}>{e.stopName}</Text>
              <Text style={[styles.etaMin, e.stopName === destStop?.name && { color: COLORS.green }]}>
                ~{e.etaMinutes} min
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* ── Spacer ── */}
      <View style={{ height: 40 }} />

      {/* ── Route picker modal ── */}
      <Modal visible={routeModalOpen} animationType="slide" transparent onRequestClose={() => setRouteModalOpen(false)}>
        <View style={styles.modal}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Pick a Route</Text>
            <FlatList
              data={routes}
              keyExtractor={(r) => r.id}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.modalItem} onPress={() => selectRoute(item)} activeOpacity={0.7}>
                  <View style={[styles.routeDot, { backgroundColor: item.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalItemPrimary}>{item.route_number}</Text>
                    <Text style={styles.modalItemSub} numberOfLines={1}>{item.name}</Text>
                  </View>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.emptyText}>No routes available</Text>}
            />
            <TouchableOpacity style={styles.modalClose} onPress={() => setRouteModalOpen(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Stop picker modal ── */}
      <Modal visible={stopModalOpen} animationType="slide" transparent onRequestClose={() => setStopModalOpen(false)}>
        <View style={styles.modal}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Your Destination Stop</Text>
            <FlatList
              data={stops}
              keyExtractor={(s) => s.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.modalItem}
                  onPress={() => { setDestStop(item); setStopModalOpen(false); }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.stopSeq}>#{item.sequence}</Text>
                  <Text style={styles.modalItemPrimary}>{item.name}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={styles.emptyText}>Loading stops…</Text>}
            />
            <TouchableOpacity style={styles.modalClose} onPress={() => setStopModalOpen(false)}>
              <Text style={styles.modalCloseText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content:   { padding: 20, paddingTop: 16 },

  permBanner: {
    backgroundColor: COLORS.amber + "22", borderColor: COLORS.amber + "55",
    borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 20,
  },
  permBannerText: { color: COLORS.amber, fontWeight: "700", fontSize: 14, textAlign: "center" },

  sectionLabel: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700",
    letterSpacing: 1, textTransform: "uppercase", marginBottom: 8, marginTop: 16 },

  picker: {
    backgroundColor: COLORS.bgCard, borderRadius: 14, borderWidth: 1,
    borderColor: COLORS.border, padding: 16, flexDirection: "row",
    alignItems: "center", justifyContent: "space-between",
  },
  pickerValue:        { color: COLORS.textPrimary, fontSize: 16, fontWeight: "700" },
  pickerSub:          { color: COLORS.textSecondary, fontSize: 13, marginTop: 2 },
  pickerPlaceholder:  { color: COLORS.textMuted, fontSize: 15 },
  chevron:            { color: COLORS.textMuted, fontSize: 22 },
  routeDot:           { width: 12, height: 12, borderRadius: 6 },

  trackBtn: {
    marginTop: 24, backgroundColor: COLORS.blue, borderRadius: 16,
    paddingVertical: 16, alignItems: "center",
    shadowColor: COLORS.blue, shadowOpacity: 0.4, shadowOffset: { width: 0, height: 6 }, shadowRadius: 12,
    elevation: 8,
  },
  trackBtnStop:     { backgroundColor: COLORS.red,
    shadowColor: COLORS.red },
  trackBtnDisabled: { backgroundColor: COLORS.bgCard, shadowOpacity: 0 },
  trackBtnText:     { color: "#fff", fontSize: 16, fontWeight: "900", letterSpacing: 0.5 },

  statusCard: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: COLORS.bgCard, borderRadius: 12, padding: 14, marginTop: 18,
    borderWidth: 1, borderColor: COLORS.border,
  },
  statusText: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "600", flex: 1 },

  busCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 16, padding: 18, marginTop: 16,
    borderLeftWidth: 4, borderWidth: 1, borderColor: COLORS.border,
  },
  busCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  busCardRoute:  { color: COLORS.textPrimary, fontSize: 16, fontWeight: "900" },
  busCardAt:     { color: COLORS.textSecondary, fontSize: 14, marginBottom: 2 },
  busCardNext:   { color: COLORS.textSecondary, fontSize: 13 },
  crowdPill:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  crowdPillText: { fontSize: 12, fontWeight: "700" },

  stopsAwayRow:  { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 14 },
  stopsAwayNum:  { color: COLORS.textPrimary, fontSize: 40, fontWeight: "900", lineHeight: 44 },
  stopsAwayLabel:{ color: COLORS.textSecondary, fontSize: 14 },

  etaRow:         { flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    paddingVertical: 6, borderBottomColor: COLORS.border, borderBottomWidth: 1 },
  etaRowHighlight:{ backgroundColor: COLORS.green + "12", marginHorizontal: -12, paddingHorizontal: 12, borderRadius: 8 },
  etaLabel:       { color: COLORS.textSecondary, fontSize: 13 },
  etaValue:       { color: COLORS.amber, fontSize: 15, fontWeight: "700" },

  notifStatus: {
    backgroundColor: COLORS.green + "15", borderRadius: 12, borderWidth: 1,
    borderColor: COLORS.green + "33", padding: 12, marginTop: 14,
  },
  notifStatusText: { color: COLORS.green, fontSize: 13, fontWeight: "600" },

  etaTable:     { backgroundColor: COLORS.bgCard, borderRadius: 14, padding: 16, marginTop: 16, borderWidth: 1, borderColor: COLORS.border },
  etaTableTitle:{ color: COLORS.textSecondary, fontSize: 12, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 },
  etaStopName:  { color: COLORS.textPrimary, fontSize: 13, flex: 1 },
  etaMin:       { color: COLORS.amber, fontSize: 13, fontWeight: "700" },

  // Modals
  modal:       { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "flex-end" },
  modalSheet:  { backgroundColor: COLORS.bgCard, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "75%", paddingBottom: 24 },
  modalTitle:  { color: COLORS.textPrimary, fontSize: 18, fontWeight: "900", padding: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  modalItem:   { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border + "66" },
  modalItemPrimary: { color: COLORS.textPrimary, fontSize: 15, fontWeight: "700" },
  modalItemSub:     { color: COLORS.textSecondary, fontSize: 13 },
  stopSeq:     { color: COLORS.textMuted, fontSize: 13, width: 28 },
  modalClose:  { marginHorizontal: 20, marginTop: 16, backgroundColor: COLORS.bgInput, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  modalCloseText: { color: COLORS.textPrimary, fontWeight: "700", fontSize: 15 },
  emptyText:   { color: COLORS.textMuted, padding: 24, textAlign: "center" },
});
