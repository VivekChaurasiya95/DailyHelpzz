import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Edit3,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  RefreshCw,
} from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import {
  getCurrentGpsCoords,
  type GpsCoords,
  openDeviceDialer,
  sendDeviceSms,
} from "@/lib/comms";
import { geocodeLocationText } from "@dailyhelpz/shared";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic } from "@/components/PremiumUI";
import OlaMap from "@/components/OlaMap";

interface NearbyProvider {
  id: string;
  name: string;
  category: string;
  serviceTag: string;
  addressLabel: string;
  phoneLabel: string;
  latitude: number | null;
  longitude: number | null;
  availabilityLabel: string;
  distanceKm: number | null;
}

export default function NearbyServicesTab() {
  const { persona, familyId } = usePersona();
  const [coords, setCoords] = useState<GpsCoords | null>(null);
  const [providers, setProviders] = useState<NearbyProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [routeTarget, setRouteTarget] = useState<{
    lat: number;
    lng: number;
    name?: string;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchProvidersForCoords = useCallback(
    async (targetCoords: GpsCoords) => {
      const res = await apiFetch<{ providers: NearbyProvider[] }>(
        `/api/providers/nearby?lat=${targetCoords.lat}&lng=${targetCoords.lng}`,
        persona.id
      );
      const olaKey = process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY;
      const resolvedProviders = await Promise.all(
        res.providers.map(async (p) => {
          const isLegacyDelhiDefault =
            (p.latitude === 28.6145 && p.longitude === 77.21) ||
            (p.latitude === 28.6139 && p.longitude === 77.209);
          const looksLikeDelhi = /delhi|aiims|connaught/i.test(
            p.addressLabel ?? ""
          );
          if (
            p.addressLabel &&
            (p.latitude == null ||
              p.longitude == null ||
              (isLegacyDelhiDefault && !looksLikeDelhi))
          ) {
            const geo = await geocodeLocationText(p.addressLabel, olaKey);
            if (geo) {
              return { ...p, latitude: geo.lat, longitude: geo.lng };
            }
          }
          return p;
        })
      );
      setProviders(resolvedProviders);
    },
    [persona.id]
  );

  const loadNearby = useCallback(async () => {
    setLoading(true);
    setStatusMsg(null);
    setRouteTarget(null);
    try {
      const gps = await getCurrentGpsCoords();
      setCoords(gps);
      await fetchProvidersForCoords(gps);
    } catch (error) {
      setStatusMsg(
        error instanceof Error
          ? error.message
          : "Unable to load nearby services. Please retry."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchProvidersForCoords]);

  const handleSetEnteredLocation = async () => {
    const query = locationInput.trim();
    if (query.length < 2) {
      setStatusMsg("Please enter a locality, address, or city.");
      return;
    }
    safeHaptic();
    setGeocoding(true);
    setStatusMsg(null);
    setRouteTarget(null);
    try {
      const found = await geocodeLocationText(
        query,
        process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY
      );
      if (!found) {
        setStatusMsg("Could not locate that address. Try adding city or area.");
        return;
      }
      const nextCoords: GpsCoords = {
        lat: found.lat,
        lng: found.lng,
        source: "entered-location",
        label: found.formattedAddress ?? query,
      };
      setCoords(nextCoords);
      await fetchProvidersForCoords(nextCoords);
      setStatusMsg(`Marked location: ${found.formattedAddress ?? query}`);
    } catch (error) {
      setStatusMsg(
        error instanceof Error ? error.message : "Failed to mark location."
      );
    } finally {
      setGeocoding(false);
    }
  };

  useEffect(() => {
    void loadNearby();
  }, [loadNearby]);

  const handleSavePhone = async (providerId: string) => {
    if (phoneDraft.trim().length < 5 || !familyId) return;
    safeHaptic();
    await apiFetch(
      `/api/families/${familyId}/providers/${providerId}`,
      persona.id,
      {
        method: "PATCH",
        body: JSON.stringify({ phoneLabel: phoneDraft.trim() }),
      }
    );
    setEditingId(null);
    setStatusMsg("Updated provider contact number.");
    await loadNearby();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.title}>Nearby Services &amp; GPS</Text>
          <Text style={styles.sub}>
            Demo service contacts sorted by distance from your location
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            safeHaptic();
            void loadNearby();
          }}
          style={styles.refreshBtn}
        >
          <RefreshCw size={15} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* Device location or entered location */}
      <View style={styles.gpsCard}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <MapPin size={15} color={COLORS.primary} />
          <Text style={styles.gpsTitle} numberOfLines={1}>
            {coords?.label
              ? coords.label
              : coords
                ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                : "Locating..."}
          </Text>
        </View>
        <Text style={styles.gpsSub}>
          {coords?.source === "entered-location"
            ? "Entered location"
            : coords?.source === "demo-house-fallback"
              ? "Using demo home location"
              : "Device GPS location"}
          {coords ? ` · ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : ""}
        </Text>
        <View style={styles.locationSearchRow}>
          <TextInput
            value={locationInput}
            onChangeText={setLocationInput}
            placeholder="Enter area, address, or city to mark"
            placeholderTextColor={COLORS.inkMuted}
            onSubmitEditing={() => void handleSetEnteredLocation()}
            style={styles.locationInput}
          />
          <TouchableOpacity
            onPress={() => void handleSetEnteredLocation()}
            disabled={geocoding}
            style={styles.markBtn}
          >
            <Text style={styles.markBtnText}>
              {geocoding ? "..." : "Mark"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <OlaMap
        title="Nearby Services Map"
        places={providers}
        location={coords}
        routeTo={routeTarget}
        expanded={mapExpanded}
        onExpandedChange={(next) => {
          setMapExpanded(next);
          if (!next) setRouteTarget(null);
        }}
      />

      {statusMsg && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{statusMsg}</Text>
        </View>
      )}

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
      ) : (
        providers.map((p) => (
          <View key={p.id} style={styles.card}>
            <View style={styles.topRow}>
              <View style={styles.tagBadge}>
                <Text style={styles.tagText}>{p.serviceTag}</Text>
              </View>
              {p.distanceKm != null && (
                <Text style={styles.distance}>{p.distanceKm} km away</Text>
              )}
            </View>

            <Text style={styles.name}>{p.name}</Text>
            <Text style={styles.meta}>{p.addressLabel}</Text>
            <Text style={styles.avail}>{p.availabilityLabel}</Text>

            {editingId === p.id ? (
              <View style={styles.editRow}>
                <TextInput
                  value={phoneDraft}
                  onChangeText={setPhoneDraft}
                  placeholder="+91..."
                  keyboardType="phone-pad"
                  style={styles.phoneInput}
                />
                <TouchableOpacity
                  onPress={() => handleSavePhone(p.id)}
                  style={styles.saveBtn}
                >
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.phoneRow}>
                <Text style={styles.phoneText}>Contact: {p.phoneLabel}</Text>
                <TouchableOpacity
                  onPress={() => {
                    setEditingId(p.id);
                    setPhoneDraft(p.phoneLabel);
                  }}
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                >
                  <Edit3 size={12} color={COLORS.primary} />
                  <Text style={styles.editLink}>Edit</Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.actions}>
              <TouchableOpacity
                onPress={async () => {
                  safeHaptic();
                  await sendDeviceSms(
                    p.phoneLabel,
                    `DailyHelpz (${persona.name}): Requesting ${p.serviceTag} assistance from ${p.name}. Please confirm availability.`
                  );
                  setStatusMsg(`Opened SMS composer for ${p.name}.`);
                }}
                style={styles.actionBtn}
              >
                <MessageSquare size={14} color={COLORS.ink} />
                <Text style={styles.actionText}>SMS</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={async () => {
                  safeHaptic();
                  await openDeviceDialer(p.phoneLabel);
                }}
                style={styles.actionBtn}
              >
                <Phone size={14} color={COLORS.primary} />
                <Text style={[styles.actionText, { color: COLORS.primary }]}>
                  Call
                </Text>
              </TouchableOpacity>

              {p.latitude != null && p.longitude != null && coords && (
                <TouchableOpacity
                  onPress={() => {
                    safeHaptic();
                    setRouteTarget({
                      lat: p.latitude!,
                      lng: p.longitude!,
                      name: p.name,
                    });
                    setMapExpanded(true);
                  }}
                  style={styles.routeBtn}
                >
                  <Navigation size={14} color="#FFFFFF" />
                  <Text style={styles.routeText}>View Route</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 36 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  title: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkMuted, marginTop: 2 },
  refreshBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 999,
    padding: 10,
  },
  gpsCard: {
    backgroundColor: COLORS.surfaceTint,
    borderColor: COLORS.borderTint,
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  gpsTitle: { fontSize: 13, fontWeight: "700", color: COLORS.primary },
  gpsSub: { fontSize: 11, color: COLORS.inkSecondary },
  locationSearchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  locationInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.ink,
  },
  markBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  markBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  toast: {
    backgroundColor: COLORS.emeraldBg,
    borderRadius: 12,
    padding: 10,
  },
  toastText: { fontSize: 12, fontWeight: "600", color: COLORS.emeraldInk },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
    ...CARD_SHADOW,
  },
  tagBadge: {
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: { fontSize: 11, fontWeight: "700", color: COLORS.primary },
  distance: { fontSize: 12, fontWeight: "700", color: COLORS.inkSecondary },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  avail: { fontSize: 12, color: COLORS.primary, fontWeight: "600" },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 4,
  },
  phoneText: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  editLink: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
  editRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  phoneInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  actions: { flexDirection: "row", gap: 8, marginTop: 4 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 10,
  },
  actionText: { fontSize: 12, fontWeight: "700", color: COLORS.ink },
  routeBtn: {
    flex: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 10,
  },
  routeText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
});

