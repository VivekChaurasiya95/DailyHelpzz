import { Linking, Platform } from "react-native";
import * as Location from "expo-location";
import * as SMS from "expo-sms";

export interface GpsCoords {
  lat: number;
  lng: number;
  source: "device-gps" | "browser-geolocation" | "demo-house-fallback";
}

// Placeholder for Google Maps API key (used when embedded Maps SDK is enabled)
export const GOOGLE_MAPS_API_KEY_PLACEHOLDER =
  (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env?.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

export const DEMO_HOUSE_COORDS: GpsCoords = {
  lat: 28.6139,
  lng: 77.209,
  source: "demo-house-fallback",
};

/**
 * Send a booking SMS using device-native SMS (expo-sms on mobile, sms: URI fallback on web).
 */
export async function sendDeviceSms(
  phoneNumber: string,
  message: string
): Promise<{ sent: boolean; method: string }> {
  const cleanPhone = phoneNumber.replace(/[^\d+]/g, "");
  try {
    const isAvailable = await SMS.isAvailableAsync();
    if (isAvailable) {
      const { result } = await SMS.sendSMSAsync([cleanPhone], message);
      return { sent: result !== "cancelled", method: "expo-sms" };
    }
  } catch {
    // Fallback to sms: URL scheme
  }

  const sep = Platform.OS === "ios" ? "&" : "?";
  const url = `sms:${cleanPhone}${sep}body=${encodeURIComponent(message)}`;
  await Linking.openURL(url).catch(() => {});
  return { sent: true, method: "sms-uri" };
}

/**
 * Launch device-native Phone Dialer (404Error ACTION_CALL / tel: pattern).
 */
export async function openDeviceDialer(phoneNumber: string): Promise<void> {
  const cleanPhone = phoneNumber.replace(/[^\d+]/g, "");
  await Linking.openURL(`tel:${cleanPhone}`).catch(() => {});
}

/**
 * Get current GPS coordinates for nearby service discovery & route tracking.
 */
export async function getCurrentGpsCoords(): Promise<GpsCoords> {
  if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.geolocation) {
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            source: "browser-geolocation",
          }),
        () => resolve(DEMO_HOUSE_COORDS),
        { timeout: 4000 }
      );
    });
  }

  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === "granted") {
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        source: "device-gps",
      };
    }
  } catch {
    // Fall back to demo house location
  }

  return DEMO_HOUSE_COORDS;
}

/**
 * Open turn-by-turn route in Google Maps (works with or without a Google Maps API key).
 */
export async function openRouteToProvider(
  origin: GpsCoords,
  destLat: number,
  destLng: number
): Promise<void> {
  const url = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destLat},${destLng}&travelmode=driving`;
  await Linking.openURL(url).catch(() => {});
}

