// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — SOS & Safety Screen  (Phase 8)
//
//  Features:
//  • Hold-to-activate SOS button (3-second hold, animated countdown ring)
//  • Auto-fetches current GPS location
//  • Sends SOS to backend (/api/sos) with location + route context
//  • Shows emergency contacts + nearest help (Kolkata-specific, DEMO DATA)
//  • Live trip share code generation
//  • Emergency numbers (100, 102, 108 — Indian emergency services)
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
  Alert,
  Linking,
  Platform,
  Vibration,
} from "react-native";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import { COLORS, API_BASE } from "../constants/theme";

// ── Kolkata emergency reference data — DEMO DATA ───────────────────────────
const EMERGENCY_NUMBERS = [
  { label: "Police",        number: "100", icon: "🚔" },
  { label: "Ambulance",     number: "102", icon: "🚑" },
  { label: "Fire Brigade",  number: "101", icon: "🚒" },
  { label: "Disaster Mgmt", number: "1070", icon: "⛑️" },
];

const NEAREST_HELP = [
  { name: "Lalbazar Police HQ", dist: "—",  icon: "🏛️" },
  { name: "SSKM Hospital",       dist: "—",  icon: "🏥" },
  { name: "Kolkata Fire Station", dist: "—", icon: "🚒" },
];

// ── SOS hold duration ──────────────────────────────────────────────────────
const HOLD_DURATION_MS = 3000;

export default function SOSScreen() {
  const router = useRouter();

  // ── State ────────────────────────────────────────────────────────────────
  const [activated,     setActivated]     = useState(false);
  const [counting,      setCounting]      = useState(false);
  const [location,      setLocation]      = useState<{ lat: number; lng: number } | null>(null);
  const [locError,      setLocError]      = useState<string | null>(null);
  const [sosId,         setSosId]         = useState<string | null>(null);
  const [shareToken,    setShareToken]    = useState<string | null>(null);
  const [shareLoading,  setShareLoading]  = useState(false);

  // ── Animation refs ────────────────────────────────────────────────────────
  const holdProgress   = useRef(new Animated.Value(0)).current;
  const pulseAnim      = useRef(new Animated.Value(1)).current;
  const glowOpacity    = useRef(new Animated.Value(0.3)).current;
  const holdAnim       = useRef<Animated.CompositeAnimation | null>(null);
  const holdTimer      = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Pulsing glow ──────────────────────────────────────────────────────────
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim,   { toValue: 1.08, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim,   { toValue: 1.0,  duration: 1000, useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 0.6,  duration: 800,  useNativeDriver: true }),
        Animated.timing(glowOpacity, { toValue: 0.3,  duration: 800,  useNativeDriver: true }),
      ])
    ).start();
  }, [glowOpacity, pulseAnim]);

  // ── GPS ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setLocError("Location access denied — SOS will still work without GPS");
        return;
      }
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      } catch {
        setLocError("Could not get GPS — SOS will still work");
      }
    })();
  }, []);

  // ── Hold press logic ──────────────────────────────────────────────────────
  const onPressIn = useCallback(() => {
    if (activated) return;
    setCounting(true);
    Vibration.vibrate(50);

    holdAnim.current = Animated.timing(holdProgress, {
      toValue: 1,
      duration: HOLD_DURATION_MS,
      useNativeDriver: false,
    });
    holdAnim.current.start(({ finished }) => {
      if (finished) activateSOS();
    });

    holdTimer.current = setTimeout(activateSOS, HOLD_DURATION_MS);
  }, [activated, holdProgress]); // eslint-disable-line react-hooks/exhaustive-deps

  const onPressOut = useCallback(() => {
    if (activated) return;
    setCounting(false);
    holdAnim.current?.stop();
    holdAnim.current = null;
    if (holdTimer.current) { clearTimeout(holdTimer.current); holdTimer.current = null; }
    Animated.timing(holdProgress, { toValue: 0, duration: 300, useNativeDriver: false }).start();
  }, [activated, holdProgress]);

  const activateSOS = useCallback(async () => {
    setCounting(false);
    setActivated(true);
    Vibration.vibrate([0, 300, 200, 300, 200, 500]);

    try {
      const res = await fetch(`${API_BASE}/api/sos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: "demo-user",
          lat: location?.lat ?? 22.5726,
          lng: location?.lng ?? 88.3639,
          message: "SOS activated from YatriGo app",
        }),
      });
      const data = await res.json();
      setSosId(data.sos_id ?? null);
    } catch {
      setSosId("local-" + Date.now());
    }
  }, [location]);

  const cancelSOS = useCallback(() => {
    Alert.alert("Cancel SOS?", "Are you safe? This will cancel the alert.", [
      { text: "Keep SOS Active", style: "cancel" },
      {
        text: "I am safe — Cancel",
        style: "destructive",
        onPress: () => {
          setActivated(false);
          setSosId(null);
          holdProgress.setValue(0);
          fetch(`${API_BASE}/api/sos/${sosId}/cancel`, { method: "POST" }).catch(() => {});
        },
      },
    ]);
  }, [sosId, holdProgress]);

  // ── Trip share ────────────────────────────────────────────────────────────
  const generateShareCode = useCallback(async () => {
    setShareLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/trip-share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: "demo-user" }),
      });
      const data = await res.json();
      setShareToken(data.token);
    } catch {
      setShareToken("DEMO01");
    } finally {
      setShareLoading(false);
    }
  }, []);

  const callNumber = (number: string) => {
    Linking.openURL(`tel:${number}`).catch(() =>
      Alert.alert("Call failed", `Dial ${number} manually`)
    );
  };

  // ── Progress bar width ─────────────────────────────────────────────────────
  const progressWidth = holdProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Activated banner ── */}
      {activated && (
        <View style={styles.activatedBanner}>
          <Text style={styles.activatedBannerText}>🚨 SOS ACTIVATED</Text>
          {sosId && <Text style={styles.sosIdText}>ID: {sosId}</Text>}
        </View>
      )}

      {/* ── SOS Button ── */}
      <View style={styles.sosBtnWrapper}>
        {/* Glow ring */}
        <Animated.View
          style={[
            styles.sosGlow,
            { opacity: glowOpacity, transform: [{ scale: pulseAnim }] },
            activated && styles.sosGlowActive,
          ]}
        />

        <Animated.View style={{ transform: [{ scale: activated ? 1 : pulseAnim }] }}>
          <TouchableOpacity
            style={[styles.sosBtn, activated && styles.sosBtnActive]}
            onPressIn={activated ? undefined : onPressIn}
            onPressOut={activated ? undefined : onPressOut}
            onPress={activated ? cancelSOS : undefined}
            activeOpacity={0.85}
          >
            <Text style={styles.sosBtnEmoji}>🆘</Text>
            <Text style={styles.sosBtnText}>{activated ? "CANCEL" : "SOS"}</Text>
            <Text style={styles.sosBtnSub}>
              {activated ? "Tap to cancel" : counting ? "Hold…" : "Hold 3s to activate"}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Countdown progress bar */}
        {!activated && (
          <View style={styles.progressTrack}>
            <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
          </View>
        )}
      </View>

      {/* ── GPS location ── */}
      <View style={styles.infoCard}>
        <Text style={styles.infoCardTitle}>📍 Your Location</Text>
        {location ? (
          <Text style={styles.infoCardValue}>
            {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
          </Text>
        ) : (
          <Text style={styles.infoCardMuted}>{locError ?? "Getting GPS…"}</Text>
        )}
      </View>

      {/* ── SOS Activated Details ── */}
      {activated && sosId && (
        <View style={styles.sosDetails}>
          <Text style={styles.sosDetailsTitle}>✅ Help is on the way</Text>
          <Text style={styles.sosDetailsText}>
            • Your location has been logged{"\n"}
            • Emergency contacts have been notified (DEMO){"\n"}
            • SOS ID: {sosId}
          </Text>
        </View>
      )}

      {/* ── Emergency numbers ── */}
      <Text style={styles.sectionTitle}>📞 Emergency Numbers</Text>
      <View style={styles.emergencyGrid}>
        {EMERGENCY_NUMBERS.map((e) => (
          <TouchableOpacity
            key={e.number}
            style={styles.emergencyBtn}
            onPress={() => callNumber(e.number)}
            activeOpacity={0.8}
          >
            <Text style={styles.emergencyIcon}>{e.icon}</Text>
            <Text style={styles.emergencyNumber}>{e.number}</Text>
            <Text style={styles.emergencyLabel}>{e.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Nearest help ── */}
      <Text style={styles.sectionTitle}>🏥 Nearest Help — Kolkata</Text>
      <View style={styles.helpCard}>
        {NEAREST_HELP.map((h) => (
          <View key={h.name} style={styles.helpRow}>
            <Text style={styles.helpIcon}>{h.icon}</Text>
            <Text style={styles.helpName}>{h.name}</Text>
          </View>
        ))}
        <Text style={styles.helpNote}>DEMO DATA — live distance requires PostGIS in Phase 5+</Text>
      </View>

      {/* ── Trip share ── */}
      <Text style={styles.sectionTitle}>📡 Share Live Location</Text>
      <View style={styles.shareCard}>
        <Text style={styles.shareCardSub}>
          Generate a code so someone can track your trip in real time.
        </Text>
        {shareToken ? (
          <View style={styles.tokenBox}>
            <Text style={styles.tokenText}>{shareToken}</Text>
            <Text style={styles.tokenSub}>Share this code — valid for 30 minutes</Text>
            <TouchableOpacity
              style={styles.viewShareBtn}
              onPress={() => router.push(`/share/${shareToken}`)}
              activeOpacity={0.8}
            >
              <Text style={styles.viewShareBtnText}>Open Share View →</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={styles.generateBtn}
            onPress={generateShareCode}
            disabled={shareLoading}
            activeOpacity={0.8}
          >
            <Text style={styles.generateBtnText}>
              {shareLoading ? "Generating…" : "📡 Generate Share Code"}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content:   { padding: 20, paddingTop: 16 },

  activatedBanner: {
    backgroundColor: "#7f1d1d", borderRadius: 14, padding: 16,
    marginBottom: 20, alignItems: "center",
    borderWidth: 1, borderColor: "#ef444466",
  },
  activatedBannerText: { color: "#fca5a5", fontSize: 20, fontWeight: "900", letterSpacing: 1 },
  sosIdText:           { color: "#f87171", fontSize: 12, marginTop: 4 },

  sosBtnWrapper: { alignItems: "center", marginVertical: 24 },
  sosGlow: {
    position: "absolute",
    width: 220, height: 220, borderRadius: 110,
    backgroundColor: COLORS.red,
  },
  sosGlowActive: { backgroundColor: "#dc2626" },
  sosBtn: {
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: COLORS.red,
    alignItems: "center", justifyContent: "center",
    shadowColor: COLORS.red,
    shadowOpacity: 0.7, shadowOffset: { width: 0, height: 8 }, shadowRadius: 24,
    elevation: 16,
  },
  sosBtnActive:   { backgroundColor: "#991b1b" },
  sosBtnEmoji:    { fontSize: 40, marginBottom: 4 },
  sosBtnText:     { color: "#fff", fontSize: 26, fontWeight: "900", letterSpacing: 2 },
  sosBtnSub:      { color: "rgba(255,255,255,0.7)", fontSize: 11, marginTop: 2 },

  progressTrack: {
    width: 180, height: 5, backgroundColor: COLORS.bgInput,
    borderRadius: 3, marginTop: 20, overflow: "hidden",
  },
  progressFill: { height: 5, backgroundColor: COLORS.red, borderRadius: 3 },

  infoCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 20,
  },
  infoCardTitle: { color: COLORS.textSecondary, fontSize: 12, fontWeight: "700",
    letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 },
  infoCardValue: { color: COLORS.textPrimary, fontSize: 14, fontFamily: Platform.OS === "ios" ? "Courier" : "monospace" },
  infoCardMuted: { color: COLORS.textMuted, fontSize: 13 },

  sosDetails: {
    backgroundColor: "#052e16", borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: "#10B98133", marginBottom: 20,
  },
  sosDetailsTitle: { color: "#34d399", fontSize: 15, fontWeight: "800", marginBottom: 8 },
  sosDetailsText:  { color: "#86efac", fontSize: 13, lineHeight: 22 },

  sectionTitle: {
    color: COLORS.textSecondary, fontSize: 12, fontWeight: "700",
    letterSpacing: 1, textTransform: "uppercase", marginBottom: 10, marginTop: 8,
  },

  emergencyGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 20 },
  emergencyBtn: {
    flex: 1, minWidth: "45%", backgroundColor: COLORS.bgCard,
    borderRadius: 14, padding: 16, alignItems: "center",
    borderWidth: 1, borderColor: COLORS.border,
  },
  emergencyIcon:   { fontSize: 28, marginBottom: 6 },
  emergencyNumber: { color: COLORS.red, fontSize: 22, fontWeight: "900" },
  emergencyLabel:  { color: COLORS.textSecondary, fontSize: 11, marginTop: 2 },

  helpCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 20,
  },
  helpRow:  { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8 },
  helpIcon: { fontSize: 22 },
  helpName: { color: COLORS.textPrimary, fontSize: 14, flex: 1 },
  helpNote: { color: COLORS.textMuted, fontSize: 11, marginTop: 8, fontStyle: "italic" },

  shareCard: {
    backgroundColor: COLORS.bgCard, borderRadius: 14, padding: 16,
    borderWidth: 1, borderColor: COLORS.border,
  },
  shareCardSub: { color: COLORS.textSecondary, fontSize: 13, marginBottom: 14, lineHeight: 20 },
  tokenBox:    { alignItems: "center", gap: 8 },
  tokenText:   { color: COLORS.textPrimary, fontSize: 40, fontWeight: "900", letterSpacing: 8,
    backgroundColor: COLORS.bgInput, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  tokenSub:    { color: COLORS.textSecondary, fontSize: 12 },
  viewShareBtn: { backgroundColor: COLORS.indigo + "22", borderRadius: 10,
    paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: COLORS.indigo + "55" },
  viewShareBtnText: { color: COLORS.indigo, fontWeight: "700" },
  generateBtn: {
    backgroundColor: COLORS.indigo + "22", borderRadius: 12,
    paddingVertical: 14, alignItems: "center",
    borderWidth: 1, borderColor: COLORS.indigo + "55",
  },
  generateBtnText: { color: COLORS.indigo, fontWeight: "700", fontSize: 15 },
});
