// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — All Routes Screen (Phase 2)
//  Fetches GET /api/routes?city=kolkata and lists all routes as cards.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { COLORS, CROWD_CONFIG, API_BASE, loadSavedApiBase } from "../constants/theme";
import { KOLKATA_ROUTES } from "../constants/kolkataData";

interface RouteSummary {
  id: string;
  route_number: string;
  name: string;
  direction: string;
  color: string;
  stop_count: number;
  terminal_start: string;
  terminal_end: string;
  active_buses: number;
  crowd_level: "LOW" | "MEDIUM" | "HIGH";
  crowd_label: string;
}

const LOCAL_ROUTE_SUMMARIES: RouteSummary[] = KOLKATA_ROUTES.map((r) => ({
  id: r.id,
  route_number: r.route_number,
  name: r.name,
  direction: r.direction,
  color: r.color,
  stop_count: r.stops.length,
  terminal_start: r.stops[0]?.name ?? "",
  terminal_end: r.stops[r.stops.length - 1]?.name ?? "",
  active_buses: r.buses.length,
  crowd_level: "LOW",
  crowd_label: "🟢 Low",
}));

export default function RoutesScreen() {
  const router = useRouter();
  const [routes, setRoutes] = useState<RouteSummary[]>(LOCAL_ROUTE_SUMMARIES);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRoutes = useCallback(async () => {
    try {
      const baseUrl = await loadSavedApiBase();
      const res = await fetch(`${baseUrl}/api/routes?city=kolkata`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) {
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          setRoutes(data.routes);
          setError(null);
        }
      }
    } catch {
      // Keep bundled routes
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchRoutes(); }, [fetchRoutes]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRoutes();
  }, [fetchRoutes]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.blue} size="large" />
        <Text style={styles.loadingText}>Loading Kolkata routes…</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      <FlatList
        data={routes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.blue}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headerTitle}>🗺 Kolkata Routes</Text>
            <Text style={styles.headerSub}>{routes.length} routes · Pull to refresh</Text>
          </View>
        }
        ListEmptyComponent={
          error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const crowd = CROWD_CONFIG[item.crowd_level];
          return (
            <TouchableOpacity
              style={[styles.card, { borderLeftColor: item.color }]}
              onPress={() =>
                router.push({
                  pathname: "/route/[id]",
                  params: { id: item.id },
                })
              }
              activeOpacity={0.8}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.numBadge, { backgroundColor: item.color + "22", borderColor: item.color + "55" }]}>
                  <Text style={[styles.num, { color: item.color }]}>{item.route_number}</Text>
                </View>
                <View style={[styles.crowdBadge, { backgroundColor: crowd.bg }]}>
                  <Text style={[styles.crowdText, { color: crowd.color }]}>{crowd.label}</Text>
                </View>
                <Text style={styles.busCount}>🚌 {item.active_buses} bus{item.active_buses !== 1 ? "es" : ""}</Text>
              </View>
              <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
              <View style={styles.terminalRow}>
                <Text style={styles.terminal} numberOfLines={1}>📍 {item.terminal_start}</Text>
                <Text style={styles.arrow}>→</Text>
                <Text style={styles.terminal} numberOfLines={1}>🏁 {item.terminal_end}</Text>
              </View>
              <Text style={styles.stopCount}>{item.stop_count} stops</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1, backgroundColor: COLORS.bg,
    alignItems: "center", justifyContent: "center", gap: 12,
  },
  loadingText: { color: COLORS.textSecondary, fontSize: 14 },
  list: { padding: 16, gap: 12 },
  header: { marginBottom: 8 },
  headerTitle: { color: COLORS.textPrimary, fontSize: 20, fontWeight: "800" },
  headerSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  errorBox: {
    backgroundColor: "#2d0a0a", borderRadius: 12,
    padding: 14, borderWidth: 1, borderColor: COLORS.red + "55",
  },
  errorText: { color: COLORS.red, fontSize: 14 },

  card: {
    backgroundColor: COLORS.bgCard, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.border, borderLeftWidth: 4, gap: 8,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  numBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 1 },
  num: { fontSize: 14, fontWeight: "900" },
  crowdBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  crowdText: { fontSize: 11, fontWeight: "700" },
  busCount: { color: COLORS.textMuted, fontSize: 11, marginLeft: "auto" },
  cardName: { color: COLORS.textPrimary, fontSize: 15, fontWeight: "700", lineHeight: 22 },
  terminalRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  terminal: { flex: 1, color: COLORS.textSecondary, fontSize: 11 },
  arrow: { color: COLORS.textMuted, fontSize: 12 },
  stopCount: { color: COLORS.textMuted, fontSize: 11 },
});
