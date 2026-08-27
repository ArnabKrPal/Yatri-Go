// ─────────────────────────────────────────────────────
//  YatriGo — Home Screen (Production Ready)
// ─────────────────────────────────────────────────────
import React, { useEffect, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  Platform,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS, API_BASE, loadSavedApiBase, saveApiBase } from "../constants/theme";
import { KOLKATA_ROUTES } from "../constants/kolkataData";

type ConnectionStatus = "checking" | "connected" | "offline";

export default function HomeScreen() {
  const router = useRouter();
  const [connStatus, setConnStatus] = useState<ConnectionStatus>("checking");
  const [fadeAnim] = useState(new Animated.Value(0));
  const [serverModalOpen, setServerModalOpen] = useState(false);
  const [customIp, setCustomIp] = useState(API_BASE);
  const [serverUrlDisplay, setServerUrlDisplay] = useState(API_BASE);

  const checkHealth = useCallback(async () => {
    try {
      const baseUrl = await loadSavedApiBase();
      setServerUrlDisplay(baseUrl);
      const res = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2500) });
      const data = await res.json();
      setConnStatus(data.status === "ok" ? "connected" : "offline");
    } catch {
      setConnStatus("offline");
    }
  }, []);

  useEffect(() => {
    // Check if first-time user
    (async () => {
      try {
        const onboarded = await AsyncStorage.getItem("@yatri_go/onboarded");
        if (!onboarded) {
          router.replace("/onboarding");
          return;
        }
      } catch {}
    })();

    checkHealth();
    Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();
    const interval = setInterval(checkHealth, 12_000);
    return () => clearInterval(interval);
  }, [checkHealth, fadeAnim, router]);

  const handleSaveServerIp = async () => {
    if (!customIp || !customIp.startsWith("http")) {
      Alert.alert("Invalid URL", "Please enter a valid URL starting with http:// or https://");
      return;
    }
    await saveApiBase(customIp);
    setServerModalOpen(false);
    setConnStatus("checking");
    checkHealth();
  };

  const statusConfig = {
    checking:  { color: "#F59E0B", label: "Checking…", dot: "#F59E0B" },
    connected: { color: "#10B981", label: "Live Server", dot: "#10B981" },
    offline:   { color: "#94A3B8", label: "Offline Mode", dot: "#64748B" },
  }[connStatus];

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View style={[styles.content, { opacity: fadeAnim }]}>

          {/* ── Top Bar ────── */}
          <View style={styles.topBar}>
            <View style={styles.cityPill}>
              <Text style={styles.cityPillText}>📍 Kolkata</Text>
            </View>
            <TouchableOpacity
              style={styles.settingsBtn}
              onPress={() => setServerModalOpen(true)}
              activeOpacity={0.7}
            >
              <Text style={styles.settingsBtnText}>⚙️</Text>
            </TouchableOpacity>
          </View>

          {/* ── Hero Header ────────────────────────────── */}
          <View style={styles.hero}>
            <Text style={styles.heroEmoji}>🚌</Text>
            <Text style={styles.heroTitle}>YatriGo</Text>
            <Text style={styles.heroTagline}>AI-Powered Smart Transit for Kolkata</Text>
          </View>

          {/* ── Primary Action: Search Banner ─────────── */}
          <TouchableOpacity
            style={styles.searchBanner}
            onPress={() => router.push("/search")}
            activeOpacity={0.85}
          >
            <View style={styles.searchIconWrap}>
              <Text style={styles.searchIconText}>🔍</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.searchBannerTitle}>Where are you going?</Text>
              <Text style={styles.searchBannerSub}>Search buses, stops & direct routes</Text>
            </View>
            <Text style={styles.searchBannerArrow}>→</Text>
          </TouchableOpacity>

          {/* ── Main Features Grid ────────────────────── */}
          <View style={styles.grid}>
            <TouchableOpacity
              style={[styles.gridCard, { backgroundColor: COLORS.purple + "18", borderColor: COLORS.purple + "44" }]}
              onPress={() => router.push("/smart")}
              activeOpacity={0.8}
            >
              <Text style={styles.gridIcon}>🤖</Text>
              <Text style={styles.gridTitle}>Smart Routes</Text>
              <Text style={styles.gridSub}>AI ranked journeys</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridCard, { backgroundColor: COLORS.green + "18", borderColor: COLORS.green + "44" }]}
              onPress={() => router.push("/map")}
              activeOpacity={0.8}
            >
              <Text style={styles.gridIcon}>🗺️</Text>
              <Text style={styles.gridTitle}>Live Map</Text>
              <Text style={styles.gridSub}>Real-time buses</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridCard, { backgroundColor: COLORS.amber + "18", borderColor: COLORS.amber + "44" }]}
              onPress={() => router.push("/report")}
              activeOpacity={0.8}
            >
              <Text style={styles.gridIcon}>📊</Text>
              <Text style={styles.gridTitle}>Report Crowd</Text>
              <Text style={styles.gridSub}>Live community signal</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.gridCard, { backgroundColor: COLORS.indigo + "18", borderColor: COLORS.indigo + "44" }]}
              onPress={() => router.push("/track")}
              activeOpacity={0.8}
            >
              <Text style={styles.gridIcon}>🔔</Text>
              <Text style={styles.gridTitle}>Track Trip</Text>
              <Text style={styles.gridSub}>Arrival & stop alerts</Text>
            </TouchableOpacity>
          </View>

          {/* ── Safety Action ─────────────────────────── */}
          <TouchableOpacity
            style={styles.safetyCard}
            onPress={() => router.push("/sos")}
            activeOpacity={0.85}
          >
            <Text style={styles.safetyIcon}>🚨</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.safetyTitle}>Safety Shield & SOS</Text>
              <Text style={styles.safetySub}>Live trip sharing & emergency contacts</Text>
            </View>
            <Text style={styles.safetyArrow}>›</Text>
          </TouchableOpacity>

          {/* ── Popular Kolkata Bus Routes ────────────── */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Popular Routes</Text>
              <TouchableOpacity onPress={() => router.push("/routes")}>
                <Text style={styles.sectionLink}>View All ({KOLKATA_ROUTES.length}) →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.routesList}>
              {KOLKATA_ROUTES.slice(0, 4).map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={[styles.routeItem, { borderLeftColor: r.color }]}
                  onPress={() =>
                    router.push({
                      pathname: "/route/[id]",
                      params: { id: r.id },
                    })
                  }
                  activeOpacity={0.8}
                >
                  <View style={[styles.routeBadge, { backgroundColor: r.color + "22", borderColor: r.color + "55" }]}>
                    <Text style={[styles.routeNumber, { color: r.color }]}>{r.route_number}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.routeName} numberOfLines={1}>{r.name}</Text>
                    <Text style={styles.routeStopsCount}>{r.stops.length} stops · {r.direction}</Text>
                  </View>
                  <Text style={styles.routeItemChevron}>›</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* ── App Tour link ─────────────────────────── */}
          <TouchableOpacity
            style={styles.tourBtn}
            onPress={() => router.push("/onboarding")}
            activeOpacity={0.8}
          >
            <Text style={styles.tourBtnText}>🎓 View App Feature Guide</Text>
          </TouchableOpacity>

        </Animated.View>
      </ScrollView>

      {/* ── Server Settings Modal ────────────────────── */}
      <Modal visible={serverModalOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>⚙️ Backend Server Settings</Text>
            <Text style={styles.modalDesc}>
              Current Backend URL:
            </Text>
            <TextInput
              style={styles.serverInput}
              value={customIp}
              onChangeText={setCustomIp}
              placeholder="http://172.20.10.4:3000"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <Text style={styles.modalHint}>
              Tip: If you change Wi-Fi or hotspot, enter your computer's IP address here without rebuilding the app.
            </Text>
            <View style={styles.modalBtns}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setServerModalOpen(false)}
              >
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveServerIp}
              >
                <Text style={styles.saveBtnText}>Save & Connect</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { paddingTop: Platform.OS === "android" ? 16 : 24, paddingBottom: 40, paddingHorizontal: 20 },
  content: { gap: 16 },

  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cityPill: {
    backgroundColor: COLORS.bgCard,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cityPillText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "700" },
  settingsBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsBtnText: { fontSize: 16 },

  hero: { alignItems: "center", marginTop: 4, marginBottom: 8 },
  heroEmoji: { fontSize: 48, marginBottom: 4 },
  heroTitle: { fontSize: 36, fontWeight: "900", color: "#FFFFFF", letterSpacing: -0.5 },
  heroTagline: { fontSize: 13, color: COLORS.textMuted, marginTop: 4 },

  searchBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.blue + "1A",
    borderColor: COLORS.blue + "66",
    borderWidth: 1.5,
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  searchIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  searchIconText: { fontSize: 20 },
  searchBannerTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: "800" },
  searchBannerSub: { color: COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  searchBannerArrow: { color: COLORS.blue, fontSize: 22, fontWeight: "900" },

  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  gridCard: {
    width: "48%",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 6,
  },
  gridIcon: { fontSize: 28 },
  gridTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: "800" },
  gridSub: { color: COLORS.textMuted, fontSize: 11 },

  safetyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.red + "14",
    borderColor: COLORS.red + "44",
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  safetyIcon: { fontSize: 26 },
  safetyTitle: { color: "#FCA5A5", fontSize: 14, fontWeight: "800" },
  safetySub: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  safetyArrow: { color: "#FCA5A5", fontSize: 20 },

  section: { gap: 12, marginTop: 4 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: "800" },
  sectionLink: { color: COLORS.blue, fontSize: 13, fontWeight: "700" },
  routesList: { gap: 8 },
  routeItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderLeftWidth: 4,
    gap: 12,
  },
  routeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  routeNumber: { fontSize: 13, fontWeight: "900" },
  routeName: { color: COLORS.textPrimary, fontSize: 13, fontWeight: "700" },
  routeStopsCount: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  routeItemChevron: { color: COLORS.textMuted, fontSize: 18 },

  tourBtn: {
    alignItems: "center",
    backgroundColor: COLORS.bgCard,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 4,
  },
  tourBtnText: { color: COLORS.textSecondary, fontSize: 13, fontWeight: "600" },

  modalOverlay: {
    flex: 1,
    backgroundColor: "#000000AA",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalContent: {
    backgroundColor: COLORS.bgCard,
    borderRadius: 20,
    padding: 22,
    width: "100%",
    maxWidth: 380,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  modalTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: "800" },
  modalDesc: { color: COLORS.textSecondary, fontSize: 12 },
  serverInput: {
    backgroundColor: COLORS.bgInput,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontSize: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalHint: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: COLORS.bgMuted,
  },
  cancelBtnText: { color: COLORS.textSecondary, fontWeight: "600" },
  saveBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: COLORS.blue,
  },
  saveBtnText: { color: "#FFFFFF", fontWeight: "700" },
});
