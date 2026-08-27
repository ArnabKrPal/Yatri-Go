// ─────────────────────────────────────────────────────────────────────────────
//  YatriGo — Notifications Utility  (Phase 7)
//
//  Provides three notification types:
//
//  1. scheduleStopAlert(routeNumber, stopName, etaMinutes)
//     → Local notification fired (etaMinutes - 2) minutes from now:
//       "🚌 Route S12 approaching — Board at Esplanade in 2 minutes!"
//
//  2. scheduleBoardingReminder(routeNumber, stopName, departureMinutes)
//     → Local notification fired (departureMinutes) minutes from now:
//       "⏰ Time to leave — your bus departs in ~3 minutes"
//
//  3. sendCrowdSpikeAlert(routeNumber, crowdLevel)
//     → Immediate local notification for crowd spikes:
//       "🔴 Route S12 is now Very Crowded — consider alternative routes"
//
//  STUB — Push notifications to other devices requires Expo push service:
//    POST https://exp.host/--/api/v2/push/send  with the stored Expo push token.
//    The backend POST /api/push-token stores the token.
//    Full push integration is left for post-hackathon production setup.
//    (Reason: APNs certificate + FCM credentials not available in this env)
// ─────────────────────────────────────────────────────────────────────────────

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// ── Configure how notifications appear while the app is foregrounded ────────
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ── Permission request ────────────────────────────────────────────────────

let _permissionGranted = false;

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === "web") return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") {
    _permissionGranted = true;
    return true;
  }

  const { status } = await Notifications.requestPermissionsAsync();
  _permissionGranted = status === "granted";
  return _permissionGranted;
}

export function isNotificationPermissionGranted() {
  return _permissionGranted;
}

// ── Expo Push Token (for server-side push — stubbed for hackathon) ─────────

/**
 * Gets the Expo push token and registers it with the backend.
 * STUB — requires physical device + Expo project ID for production.
 *
 * @param apiBase  - Backend URL
 * @param userId   - User identifier
 */
export async function registerPushToken(apiBase: string, userId: string): Promise<string | null> {
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync();
    // Fire-and-forget: register token with backend (stored in User.pushToken)
    fetch(`${apiBase}/api/push-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, token }),
    }).catch(() => {}); // non-fatal
    return token;
  } catch {
    // Silently fail — physical device + Expo project ID required
    return null;
  }
}

// ── Notification scheduling ────────────────────────────────────────────────

/**
 * Schedules a "approaching your stop" local notification.
 * Fires (etaMinutes - 2) minutes from now, or in 5s if eta is very small.
 *
 * Returns the notification identifier (use to cancel it if the user departs).
 */
export async function scheduleStopAlert(
  routeNumber: string,
  stopName: string,
  etaMinutes: number
): Promise<string | null> {
  if (!_permissionGranted) return null;

  // Fire 2 minutes before arrival (or in 5s for demo purposes if < 3min)
  const secondsUntilFire = Math.max(5, (etaMinutes - 2) * 60);

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `🚌 Route ${routeNumber} approaching`,
        body: `Board at ${stopName} in ~2 minutes — head to the stop now!`,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
        vibrate: [0, 250, 250, 250],
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntilFire,
      },
    });
    return id;
  } catch {
    return null;
  }
}

/**
 * Schedules a boarding reminder notification.
 */
export async function scheduleBoardingReminder(
  routeNumber: string,
  stopName: string,
  departureInMinutes: number
): Promise<string | null> {
  if (!_permissionGranted) return null;

  const secondsUntilFire = Math.max(3, departureInMinutes * 60);

  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: `⏰ Time to go — Route ${routeNumber}`,
        body: `Your bus departs from ${stopName} in ~${departureInMinutes} min`,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.DEFAULT,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: secondsUntilFire,
      },
    });
    return id;
  } catch {
    return null;
  }
}

/**
 * Fires an immediate notification for crowd spikes.
 * Called by the map screen when a bus's crowd level changes to HIGH.
 */
export async function sendCrowdSpikeAlert(
  routeNumber: string,
  crowdLevel: "MEDIUM" | "HIGH"
): Promise<void> {
  if (!_permissionGranted) return;

  const isHigh = crowdLevel === "HIGH";
  await Notifications.scheduleNotificationAsync({
    content: {
      title: isHigh ? `🔴 Route ${routeNumber} — Very Crowded` : `🟡 Route ${routeNumber} — Getting Busier`,
      body: isHigh
        ? "Standing room only. Consider a later bus or alternative route."
        : "Moderate crowd. You'll likely get a seat.",
      sound: isHigh,
      priority: isHigh
        ? Notifications.AndroidNotificationPriority.HIGH
        : Notifications.AndroidNotificationPriority.DEFAULT,
    },
    trigger: null, // fire immediately
  }).catch(() => {});
}

/**
 * Cancel a previously scheduled notification.
 */
export async function cancelAlert(notificationId: string): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch { /* ignore */ }
}

/**
 * Cancel ALL scheduled YatriGo notifications.
 */
export async function cancelAllAlerts(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch { /* ignore */ }
}
