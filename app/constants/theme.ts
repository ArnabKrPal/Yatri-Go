// ─────────────────────────────────────────────────────
//  YatriGo App — Design Tokens & Shared Constants
// ─────────────────────────────────────────────────────
import AsyncStorage from "@react-native-async-storage/async-storage";

export const COLORS = {
  // Backgrounds
  bg:         "#0B1120",
  bgCard:     "#111827",
  bgInput:    "#1E293B",
  bgMuted:    "#0F172A",

  // Text
  textPrimary:   "#F1F5F9",
  textSecondary: "#94A3B8",
  textMuted:     "#475569",

  // Accents
  blue:    "#3B82F6",
  indigo:  "#6366F1",
  green:   "#10B981",
  amber:   "#F59E0B",
  red:     "#EF4444",
  purple:  "#8B5CF6",
  cyan:    "#06B6D4",

  // Borders
  border:      "#1E293B",
  borderLight: "#334155",
};

export const CROWD_CONFIG = {
  LOW:    { color: "#10B981", label: "🟢 Low",    bg: "#052e16" },
  MEDIUM: { color: "#F59E0B", label: "🟡 Medium", bg: "#2d1c04" },
  HIGH:   { color: "#EF4444", label: "🔴 High",   bg: "#2d0a0a" },
};

/** Default Expo public env var — set in .env */
export let API_BASE =
  (process.env.EXPO_PUBLIC_API_URL as string) ?? "http://172.20.10.4:3000";

export async function loadSavedApiBase(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem("@yatri_go/custom_api_url");
    if (saved && saved.trim().length > 0) {
      API_BASE = saved.trim().replace(/\/$/, "");
      return API_BASE;
    }
  } catch {}
  return API_BASE;
}

export async function saveApiBase(url: string): Promise<void> {
  try {
    const cleanUrl = url.trim().replace(/\/$/, "");
    await AsyncStorage.setItem("@yatri_go/custom_api_url", cleanUrl);
    API_BASE = cleanUrl;
  } catch {}
}
