// YatriGo App — Expo Router root layout (Phase 2)
// Registers all current screens in the navigation stack
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#0B1120" },
          headerTintColor: "#FFFFFF",
          headerTitleStyle: { fontWeight: "bold", fontSize: 18 },
          contentStyle: { backgroundColor: "#0B1120" },
          headerBackTitle: "Back",
        }}
      >
        <Stack.Screen name="index"       options={{ title: "🚌 YatriGo" }} />
        <Stack.Screen name="search"      options={{ title: "Search Routes" }} />
        <Stack.Screen name="routes"      options={{ title: "All Routes" }} />
        <Stack.Screen name="map"         options={{ title: "🗺 Live Map", headerShown: false }} />
        <Stack.Screen name="report"      options={{ title: "📊 Report Crowd" }} />
        <Stack.Screen name="track"       options={{ title: "🔔 Track My Trip" }} />
        <Stack.Screen name="smart"       options={{ title: "🤖 Smart AI Routes" }} />
        <Stack.Screen name="sos"         options={{ title: "🚨 Safety Shield", headerStyle: { backgroundColor: "#1a0505" }, headerTintColor: "#f87171" }} />
        <Stack.Screen name="share/[token]" options={{ title: "📡 Live Trip Share" }} />
        <Stack.Screen name="onboarding"  options={{ headerShown: false }} />
        <Stack.Screen name="route/[id]"  options={{ title: "Route Detail" }} />
      </Stack>
    </>
  );
}
