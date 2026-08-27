// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Live Trip Share View Screen  (Phase 8)
//
//  URL: /share/[token]
//
//  Recipient opens this screen with a 6-char code from a friend.
//  Polls /api/trip-share/:token every 3s to get live bus position.
//  Shows: route, bus, current stop, crowd level, and ETA to destination.
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  TextInput,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { COLORS, CROWD_CONFIG, API_BASE } from "../../constants/theme";

interface SharedTrip {
  token: string;
  routeNumber: string;
  routeId: string;
  currentStop: string;
  nextStop: string;
  etaNextStopMin: number;
  crowd_level: string;
  crowd_label: string;
  lat: number;
  lng: number;
  timestamp: string;
  expiresAt: string;
  sharedBy?: string;
}

function PulsingDot({ color }: { color: string }) {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.6, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1.0, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, [pulse]);
  return (
    <Animated.View style={{
      width: 10, height: 10, borderRadius: 5,
      backgroundColor: color, transform: [{ scale: pulse }],
    }} />
  );
}

export default function ShareViewScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const router = useRouter();

  const [tripData,    setTripData]    = useState<SharedTrip | null>(null);
  const [error,       setError]       = useState<string | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [manualToken, setManualToken] = useState("");
  const [activeToken, setActiveToken] = useState(token ?? "");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchTrip = useCallback(async (tok: string) => {
    if (!tok) return;
    try {
      const res = await fetch(`${API_BASE}/api/trip-share/${tok}`);
      if (!res.ok) {
        setError(res.status === 404 ? "Share code not found or expired" : "Failed to load trip");
        return;
      }
      const data = await res.json();
      setTripData(data);
      setLastUpdated(new Date());
      setError(null);
    } catch {
      setError("Connection failed — retrying…");
    } finally {
      setLoading(false);
    }
  }, []);

  // Start polling when token changes
  useEffect(() => {
    if (!activeToken) { setLoading(false); return; }

    fetchTrip(activeToken);
    pollRef.current = setInterval(() => fetchTrip(activeToken), 3000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [activeToken, fetchTrip]);

  const crowd = tripData
    ? CROWD_CONFIG[tripData.crowd_level as keyof typeof CROWD_CONFIG] ?? CROWD_CONFIG.LOW
    : CROWD_CONFIG.LOW;

  if (!activeToken) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>📡 Enter Share Code</Text>
        <Text style={styles.subtitle}>Ask your friend for their 6-character trip code</Text>
        <TextInput
          style={styles.tokenInput}
          placeholder="e.g. ABC123"
          placeholderTextColor={COLORS.textMuted}
          value={manualToken}
          onChangeText={(v) => setManualToken(v.toUpperCase().slice(0, 6))}
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <TouchableOpacity
          style={[styles.joinBtn, !manualToken && { opacity: 0.4 }]}
          onPress={() => { if (manualToken) setActiveToken(manualToken); }}
          disabled={!manualToken}
          activeOpacity={0.8}
        >
          <Text style={styles.joinBtnText}>View Live Trip →</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>📡 Live Trip</Text>
          <Text style={styles.tokenDisplay}>Code: {activeToken}</Text>
        </View>
        {tripData && <PulsingDot color={COLORS.green} />}
      </View>

      {/* Loading */}
      {loading && (
        <View style={styles.statusCard}>
          <Text style={styles.statusText}>Connecting to live trip…</Text>
        </View>
      )}

      {/* Error */}
      {error && !tripData && (
        <View style={[styles.statusCard, styles.statusCardError]}>
          <Text style={[styles.statusText, { color: COLORS.red }]}>{error}</Text>
          <TouchableOpacity onPress={() => fetchTrip(activeToken)} style={styles.retryBtn}>
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Trip card */}
      {tripData && (
        <>
          <View style={styles.tripCard}>
            <View style={styles.tripCardHeader}>
              <View style={styles.routeBadge}>
                <Text style={styles.routeBadgeText}>🚌 {tripData.routeNumber}</Text>
              </View>
              <View style={[styles.crowdPill, { backgroundColor: crowd.bg }]}>
                <Text style={[styles.crowdPillText, { color: crowd.color }]}>
                  {crowd.label}
                </Text>
              </View>
            </View>

            <View style={styles.stopRow}>
              <View style={styles.stopItem}>
                <Text style={styles.stopLabel}>At stop</Text>
                <Text style={styles.stopName}>{tripData.currentStop}</Text>
              </View>
              <Text style={styles.arrow}>→</Text>
              <View style={styles.stopItem}>
                <Text style={styles.stopLabel}>Next stop</Text>
                <Text style={styles.stopName}>{tripData.nextStop}</Text>
              </View>
            </View>

            <View style={styles.etaBox}>
              <Text style={styles.etaValue}>~{tripData.etaNextStopMin} min</Text>
              <Text style={styles.etaLabel}>to next stop</Text>
            </View>

            <View style={styles.coords}>
              <Text style={styles.coordsText}>
                📍 {tripData.lat.toFixed(4)}, {tripData.lng.toFixed(4)}
              </Text>
              {lastUpdated && (
                <Text style={styles.updatedText}>
                  Updated {Math.round((Date.now() - lastUpdated.getTime()) / 1000)}s ago
                </Text>
              )}
            </View>
          </View>

          {/* Expires note */}
          {tripData.expiresAt && (
            <Text style={styles.expiresNote}>
              ⏱ Share expires {new Date(tripData.expiresAt).toLocaleTimeString()}
            </Text>
          )}
        </>
      )}

      {/* Enter different code */}
      <TouchableOpacity
        style={styles.changeCodeBtn}
        onPress={() => { setActiveToken(""); setTripData(null); setError(null); }}
        activeOpacity={0.8}
      >
        <Text style={styles.changeCodeText}>Enter different code</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content:   { padding: 24, paddingTop: 20 },

  header: { flexDirection: "row", justifyContent: "space-between",
    alignItems: "flex-start", marginBottom: 24 },
  title:        { color: COLORS.textPrimary, fontSize: 24, fontWeight: "900" },
  subtitle:     { color: COLORS.textSecondary, fontSize: 14, marginTop: 6, lineHeight: 20 },
  tokenDisplay: { color: COLORS.textSecondary, fontSize: 13, marginTop: 4 },

  tokenInput: {
    backgroundColor: COLORS.bgInput, borderRadius: 14, borderWidth: 1,
    borderColor: COLORS.border, color: COLORS.textPrimary,
    fontSize: 32, fontWeight: "900", letterSpacing: 8,
    textAlign: "center", paddingVertical: 20, marginTop: 24,
  },
  joinBtn: {
    backgroundColor: COLORS.indigo, borderRadius: 14,
    paddingVertical: 16, alignItems: "center", marginTop: 16,
  },
  joinBtnText: { color: "#fff", fontSize: 16, fontWeight: "900" },

  statusCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 14, padding: 20,
    borderWidth: 1, borderColor: COLORS.border, alignItems: "center", gap: 12,
  },
  statusCardError: { borderColor: COLORS.red + "44" },
  statusText: { color: COLORS.textSecondary, fontSize: 14 },
  retryBtn:    { backgroundColor: COLORS.bgInput, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8 },
  retryBtnText:{ color: COLORS.textPrimary, fontWeight: "700" },

  tripCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 16, padding: 20,
    borderWidth: 1, borderColor: COLORS.border, gap: 16,
  },
  tripCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  routeBadge:     { backgroundColor: COLORS.blue + "22", borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: COLORS.blue + "55" },
  routeBadgeText: { color: COLORS.blue, fontSize: 16, fontWeight: "900" },
  crowdPill:      { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  crowdPillText:  { fontSize: 13, fontWeight: "700" },

  stopRow:  { flexDirection: "row", alignItems: "center", gap: 8 },
  stopItem: { flex: 1 },
  stopLabel:{ color: COLORS.textMuted, fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  stopName: { color: COLORS.textPrimary, fontSize: 14, fontWeight: "700" },
  arrow:    { color: COLORS.textMuted, fontSize: 20 },

  etaBox:    { backgroundColor: COLORS.bgInput, borderRadius: 12, padding: 16, alignItems: "center" },
  etaValue:  { color: COLORS.amber, fontSize: 36, fontWeight: "900" },
  etaLabel:  { color: COLORS.textSecondary, fontSize: 13 },

  coords:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  coordsText:   { color: COLORS.textMuted, fontSize: 12 },
  updatedText:  { color: COLORS.green, fontSize: 11 },

  expiresNote:  { color: COLORS.textMuted, fontSize: 12, textAlign: "center", marginTop: 10 },
  changeCodeBtn:{ marginTop: 24, alignItems: "center", padding: 12 },
  changeCodeText:{ color: COLORS.textMuted, fontSize: 14, textDecoration: "underline" } as any,
});
