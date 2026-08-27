// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Route Detail Screen (Phase 2)
//
//  Shows: route info, all ordered stops, bus list, crowd & ETA placeholders.
//  Phase 3+: Live bus positions added via Socket.IO on this screen.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useLocalSearchParams, useNavigation } from "expo-router";
import { COLORS, CROWD_CONFIG, API_BASE, loadSavedApiBase } from "../../constants/theme";
import { KOLKATA_ROUTES } from "../../constants/kolkataData";

interface StopDetail {
  id: string;
  sequence: number;
  name: string;
  lat: number;
  lng: number;
}

interface RouteDetail {
  id: string;
  route_number: string;
  name: string;
  direction: string;
  color: string;
  stops: StopDetail[];
  buses: { id: string; reg: string; capacity: number }[];
  crowd_level: "LOW" | "MEDIUM" | "HIGH";
  crowd_label: string;
  next_bus_eta_minutes: number;
}

export default function RouteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();

  // Find local route immediately
  const localRoute = KOLKATA_ROUTES.find((r) => r.id === id);
  const initialData: RouteDetail | null = localRoute ? {
    id: localRoute.id,
    route_number: localRoute.route_number,
    name: localRoute.name,
    direction: localRoute.direction,
    color: localRoute.color,
    stops: localRoute.stops.map((s) => ({
      id: s.id,
      sequence: s.sequence,
      name: s.name,
      lat: s.lat,
      lng: s.lng,
    })),
    buses: localRoute.buses,
    crowd_level: "LOW",
    crowd_label: "🟢 Low",
    next_bus_eta_minutes: 4,
  } : null;

  const [route, setRoute] = useState<RouteDetail | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (route) {
      navigation.setOptions({ title: `Route ${route.route_number}` });
    }
    (async () => {
      try {
        const baseUrl = await loadSavedApiBase();
        const res = await fetch(`${baseUrl}/api/routes/${id}`, { signal: AbortSignal.timeout(3000) });
        if (res.ok) {
          const data = await res.json();
          if (data.route) {
            setRoute(data.route);
            navigation.setOptions({ title: `Route ${data.route.route_number}` });
          }
        }
      } catch (err: unknown) {
        if (!initialData) {
          setError("Failed to load route details");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id, navigation]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.blue} size="large" />
        <Text style={styles.loadingText}>Loading route…</Text>
      </View>
    );
  }

  if (error || !route) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorEmoji}>🚫</Text>
        <Text style={styles.errorText}>{error ?? "Route not found"}</Text>
      </View>
    );
  }

  const crowd = CROWD_CONFIG[route.crowd_level];

  return (
    <ScrollView
      style={{ backgroundColor: COLORS.bg }}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Route Header ────────────────────────── */}
      <View style={[styles.headerCard, { borderColor: route.color + "55" }]}>
        <View style={styles.headerTop}>
          <View style={[styles.routeNumBadge, { backgroundColor: route.color + "22", borderColor: route.color }]}>
            <Text style={[styles.routeNum, { color: route.color }]}>{route.route_number}</Text>
          </View>
          <View style={[styles.crowdBadge, { backgroundColor: crowd.bg }]}>
            <Text style={[styles.crowdText, { color: crowd.color }]}>{crowd.label}</Text>
          </View>
        </View>
        <Text style={styles.routeName}>{route.name}</Text>
        <Text style={styles.routeDir}>{route.direction}</Text>

        {/* Live stats row */}
        <View style={styles.statsRow}>
          <StatBox icon="🛑" label="Stops" value={String(route.stops.length)} />
          <StatBox icon="⏱" label="Next bus" value={`~${route.next_bus_eta_minutes} min`} color={COLORS.amber} />
          <StatBox icon="🚌" label="Active buses" value={String(route.buses.length)} color={COLORS.green} />
        </View>

        {/* DEMO DATA notice */}
        <View style={styles.demoNotice}>
          <Text style={styles.demoText}>
            ⚠️ ETA & crowd are placeholder values — live data in Phase 3+
          </Text>
        </View>
      </View>

      {/* ── Bus List ────────────────────────────── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🚌 Buses on this route</Text>
        {route.buses.map((bus) => (
          <View key={bus.id} style={styles.busCard}>
            <Text style={styles.busReg}>{bus.reg}</Text>
            <Text style={styles.busCap}>Capacity: {bus.capacity}</Text>
            {/* DEMO DATA — Phase 3 adds live GPS position */}
            <View style={styles.busStatusBadge}>
              <Text style={styles.busStatusText}>📡 Live tracking in Phase 3</Text>
            </View>
          </View>
        ))}
      </View>

      {/* ── Ordered Stop List ───────────────────── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🗺 All Stops ({route.stops.length})</Text>
        <View style={styles.stopsList}>
          {route.stops.map((stop, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === route.stops.length - 1;
            return (
              <View key={stop.id} style={styles.stopRow}>
                {/* Timeline line */}
                <View style={styles.timeline}>
                  {!isFirst && <View style={[styles.timelineLine, { backgroundColor: route.color + "44" }]} />}
                  <View
                    style={[
                      styles.timelineDot,
                      {
                        backgroundColor: isFirst ? "#10B981" : isLast ? "#EF4444" : route.color,
                        borderColor: isFirst ? "#10B981" : isLast ? "#EF4444" : route.color,
                      },
                    ]}
                  />
                  {!isLast && <View style={[styles.timelineLine, { backgroundColor: route.color + "44" }]} />}
                </View>

                {/* Stop info */}
                <View style={styles.stopInfo}>
                  <Text style={[styles.stopName, (isFirst || isLast) && styles.stopNameTerminal]}>
                    {stop.name}
                  </Text>
                  <Text style={styles.stopCoords}>
                    {stop.lat.toFixed(4)}, {stop.lng.toFixed(4)}
                  </Text>
                </View>

                {/* Sequence badge */}
                <Text style={styles.stopSeq}>{stop.sequence}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

function StatBox({
  icon,
  label,
  value,
  color,
}: {
  icon: string;
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={[styles.statValue, color ? { color } : {}]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 48 },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  loadingText: { color: COLORS.textSecondary, fontSize: 14 },
  errorEmoji: { fontSize: 48 },
  errorText: { color: COLORS.red, fontSize: 16, textAlign: "center", paddingHorizontal: 32 },

  // Header card
  headerCard: {
    backgroundColor: COLORS.bgCard,
    margin: 16,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    gap: 8,
  },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  routeNumBadge: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10, borderWidth: 1.5 },
  routeNum: { fontSize: 18, fontWeight: "900", letterSpacing: 1 },
  crowdBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  crowdText: { fontSize: 13, fontWeight: "700" },
  routeName: { color: COLORS.textPrimary, fontSize: 18, fontWeight: "800", lineHeight: 26 },
  routeDir: { color: COLORS.textSecondary, fontSize: 13 },

  statsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
    backgroundColor: COLORS.bgMuted,
    borderRadius: 12,
    padding: 12,
  },
  statBox: { flex: 1, alignItems: "center", gap: 3 },
  statIcon: { fontSize: 18 },
  statValue: { color: COLORS.textPrimary, fontSize: 16, fontWeight: "800" },
  statLabel: { color: COLORS.textMuted, fontSize: 10 },

  demoNotice: {
    backgroundColor: "#1a1200",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.amber + "44",
  },
  demoText: { color: COLORS.amber, fontSize: 12, textAlign: "center" },

  // Section
  section: { paddingHorizontal: 16, gap: 10, marginTop: 4 },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: "700" },

  // Bus cards
  busCard: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  busReg: { color: COLORS.textPrimary, fontSize: 15, fontWeight: "700" },
  busCap: { color: COLORS.textMuted, fontSize: 12 },
  busStatusBadge: {
    backgroundColor: COLORS.bgMuted,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
  },
  busStatusText: { color: COLORS.textMuted, fontSize: 11 },

  // Stops list
  stopsList: { backgroundColor: COLORS.bgCard, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, paddingVertical: 8 },
  stopRow: { flexDirection: "row", alignItems: "stretch", paddingHorizontal: 16, minHeight: 52 },
  timeline: { width: 28, alignItems: "center" },
  timelineLine: { flex: 1, width: 2 },
  timelineDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, marginVertical: 2 },
  stopInfo: { flex: 1, justifyContent: "center", paddingLeft: 12, paddingVertical: 6 },
  stopName: { color: COLORS.textSecondary, fontSize: 14, fontWeight: "500" },
  stopNameTerminal: { color: COLORS.textPrimary, fontWeight: "700" },
  stopCoords: { color: COLORS.textMuted, fontSize: 10, marginTop: 1 },
  stopSeq: { color: COLORS.textMuted, fontSize: 11, alignSelf: "center", width: 24, textAlign: "right" },
});
