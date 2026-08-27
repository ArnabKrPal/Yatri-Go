// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Onboarding Screen  (Phase 10)
//
//  Shown on first launch only (checked via AsyncStorage key "@yatri_go/onboarded").
//  3 swipeable slides with animated entry, gradient overlays, and feature bullets.
//  After completion → navigates to home (/index).
// ─────────────────────────────────────────────────────────────────────────────

import React, { useRef, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Animated,
  Dimensions,
  ViewToken,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS } from "../constants/theme";

const { width: SCREEN_W } = Dimensions.get("window");

interface Slide {
  key: string;
  emoji: string;
  title: string;
  subtitle: string;
  bullets: string[];
  accentColor: string;
}

const SLIDES: Slide[] = [
  {
    key: "welcome",
    emoji: "🚌",
    title: "Welcome to YatriGo",
    subtitle: "Your AI-powered Kolkata bus companion — built for HyperFusion 2026",
    bullets: ["11 live-simulated buses", "Real-time crowd levels", "AI route recommendations"],
    accentColor: COLORS.blue,
  },
  {
    key: "track",
    emoji: "🗺️",
    title: "Track & Plan Smarter",
    subtitle: "Live GPS maps, AI-predicted ETAs, and crowd forecasts so you never wait blindly",
    bullets: ["Live bus map with crowd heat", "AI ETA to every stop", "🔔 Stop alerts — get notified 3 stops ahead"],
    accentColor: COLORS.green,
  },
  {
    key: "safety",
    emoji: "🛡️",
    title: "Stay Safe, Always",
    subtitle: "One-tap SOS, live trip sharing, and emergency numbers built right in",
    bullets: ["SOS → instant alert with your GPS", "Share live trip with a 6-char code", "Emergency 100 / 102 / 108 on one screen"],
    accentColor: COLORS.red,
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const flatRef = useRef<FlatList>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Dot indicator animation
  const dotAnims = useRef(SLIDES.map(() => new Animated.Value(0))).current;

  const updateDots = useCallback((index: number) => {
    SLIDES.forEach((_, i) => {
      Animated.timing(dotAnims[i], {
        toValue: i === index ? 1 : 0,
        duration: 220,
        useNativeDriver: false,
      }).start();
    });
  }, [dotAnims]);

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const index = viewableItems[0]?.index ?? 0;
    setCurrentIndex(index);
    updateDots(index);
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 60 }).current;

  const goNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      flatRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
    }
  };

  const finish = async () => {
    await AsyncStorage.setItem("@yatri_go/onboarded", "true");
    router.replace("/");
  };

  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <View style={styles.container}>
      {/* Skip button */}
      <TouchableOpacity style={styles.skipBtn} onPress={finish} activeOpacity={0.7}>
        <Text style={styles.skipText}>Skip</Text>
      </TouchableOpacity>

      {/* Slides */}
      <FlatList
        ref={flatRef}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewConfig}
        renderItem={({ item }) => <SlideView slide={item} />}
      />

      {/* Dot indicators */}
      <View style={styles.dotsRow}>
        {SLIDES.map((s, i) => {
          const dotWidth = dotAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [8, 24],
          });
          const dotOpacity = dotAnims[i].interpolate({
            inputRange: [0, 1],
            outputRange: [0.35, 1],
          });
          return (
            <Animated.View
              key={s.key}
              style={[
                styles.dot,
                { width: dotWidth, opacity: dotOpacity, backgroundColor: SLIDES[i].accentColor },
              ]}
            />
          );
        })}
      </View>

      {/* CTA button */}
      <View style={styles.ctaRow}>
        {!isLast && (
          <TouchableOpacity style={styles.ctaSecondary} onPress={goNext} activeOpacity={0.8}>
            <Text style={styles.ctaSecondaryText}>Next →</Text>
          </TouchableOpacity>
        )}
        {isLast && (
          <TouchableOpacity
            style={[styles.ctaPrimary, { backgroundColor: SLIDES[currentIndex].accentColor }]}
            onPress={finish}
            activeOpacity={0.85}
          >
            <Text style={styles.ctaPrimaryText}>🚀 Get Started</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Bottom spacer */}
      <View style={{ height: 32 }} />
    </View>
  );
}

function SlideView({ slide }: { slide: Slide }) {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 450, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  return (
    <Animated.View
      style={[styles.slide, { width: SCREEN_W, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
    >
      {/* Accent glow */}
      <View style={[styles.slideGlow, { backgroundColor: slide.accentColor + "18" }]} />

      {/* Emoji icon */}
      <View style={[styles.emojiCircle, { backgroundColor: slide.accentColor + "22", borderColor: slide.accentColor + "55" }]}>
        <Text style={styles.emojiText}>{slide.emoji}</Text>
      </View>

      {/* Text */}
      <Text style={styles.slideTitle}>{slide.title}</Text>
      <Text style={styles.slideSubtitle}>{slide.subtitle}</Text>

      {/* Feature bullets */}
      <View style={styles.bulletsCard}>
        {slide.bullets.map((b, i) => (
          <View key={i} style={styles.bulletRow}>
            <View style={[styles.bulletDot, { backgroundColor: slide.accentColor }]} />
            <Text style={styles.bulletText}>{b}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },

  skipBtn:   { position: "absolute", top: 56, right: 24, zIndex: 10, padding: 8 },
  skipText:  { color: COLORS.textMuted, fontSize: 14, fontWeight: "600" },

  slide:       { flex: 1, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 32, paddingTop: 80 },
  slideGlow:   { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },

  emojiCircle: { width: 120, height: 120, borderRadius: 60, alignItems: "center",
    justifyContent: "center", borderWidth: 2, marginBottom: 32,
    shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  emojiText:   { fontSize: 56 },

  slideTitle:    { color: COLORS.textPrimary, fontSize: 28, fontWeight: "900",
    textAlign: "center", lineHeight: 36, marginBottom: 14 },
  slideSubtitle: { color: COLORS.textSecondary, fontSize: 15, textAlign: "center",
    lineHeight: 24, marginBottom: 28 },

  bulletsCard: { backgroundColor: COLORS.bgCard, borderRadius: 16, padding: 20,
    width: "100%", gap: 12, borderWidth: 1, borderColor: COLORS.border },
  bulletRow:   { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  bulletDot:   { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  bulletText:  { color: COLORS.textPrimary, fontSize: 14, flex: 1, lineHeight: 22 },

  dotsRow: { flexDirection: "row", gap: 6, alignItems: "center",
    justifyContent: "center", marginTop: 24, marginBottom: 16 },
  dot: { height: 8, borderRadius: 4 },

  ctaRow: { paddingHorizontal: 24 },
  ctaSecondary: {
    backgroundColor: COLORS.bgCard, borderRadius: 16, paddingVertical: 16,
    alignItems: "center", borderWidth: 1, borderColor: COLORS.border,
  },
  ctaSecondaryText: { color: COLORS.textPrimary, fontSize: 16, fontWeight: "800" },
  ctaPrimary: { borderRadius: 16, paddingVertical: 18, alignItems: "center",
    shadowOpacity: 0.4, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  ctaPrimaryText: { color: "#fff", fontSize: 17, fontWeight: "900", letterSpacing: 0.5 },
});
