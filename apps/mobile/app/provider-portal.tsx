import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  Bell,
  CheckCircle2,
  RefreshCw,
  Save,
  Star,
  Wrench,
  XCircle,
} from "lucide-react-native";
import { API_BASE_URL, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic, StatusPill } from "@/components/PremiumUI";

interface ProviderInsights {
  totalRequests: number;
  pendingCount: number;
  acceptedCount: number;
  completedCount: number;
  averageRating: number | null;
  reviewCount: number;
}

interface ProviderNotification {
  id: string;
  taskId: string;
  requesterName: string;
  relationshipLabel: string;
  category: string;
  summary: string;
  preferredTimeWindow: string | null;
  distanceKm: number | null;
  createdAt: string;
  isUnread: boolean;
}

interface ProviderReviewItem {
  id: string;
  authorName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

interface ProviderPortalData {
  id: string;
  name: string;
  serviceTag: string;
  phoneLabel: string;
  addressLabel: string;
  latitude: number | null;
  longitude: number | null;
  serviceArea: string | null;
  operatingHours: string | null;
  hourlyRateLabel: string | null;
  bio: string | null;
  tasks: Array<{
    id: string;
    status: string;
    providerStatus?: string | null;
    providerDistanceKm?: number | null;
    initialTemplate?: string | null;
    preferredTimeWindow: string | null;
    smsSentAt: string | null;
    smsConfirmedAt: string | null;
    request: {
      originalMessage: string;
      normalizedSummary: string | null;
      requesterProfile: { displayName: string; relationshipLabel: string };
    };
  }>;
}

export default function ProviderPortalScreen() {
  const { providerSession, clearCustomAuth } = usePersona();
  const router = useRouter();
  const [provider, setProvider] = useState<ProviderPortalData | null>(null);
  const [insights, setInsights] = useState<ProviderInsights>({
    totalRequests: 0,
    pendingCount: 0,
    acceptedCount: 0,
    completedCount: 0,
    averageRating: null,
    reviewCount: 0,
  });
  const [notifications, setNotifications] = useState<ProviderNotification[]>(
    []
  );
  const [reviews, setReviews] = useState<ProviderReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [phoneLabel, setPhoneLabel] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [operatingHours, setOperatingHours] = useState("");
  const [hourlyRateLabel, setHourlyRateLabel] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);

  const load = useCallback(async () => {
    if (!providerSession) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/provider-portal/me`, {
        headers: {
          "x-provider-id": providerSession.id,
          ...(providerSession.token
            ? { Authorization: `Bearer ${providerSession.token}` }
            : {}),
        },
      });
      const json = await res.json();
      if (res.ok && json.provider) {
        setProvider(json.provider);
        if (json.insights) setInsights(json.insights);
        if (Array.isArray(json.notifications)) {
          setNotifications(json.notifications);
        }
        if (Array.isArray(json.reviews)) setReviews(json.reviews);
        setPhoneLabel(json.provider.phoneLabel ?? "");
        setAddressLabel(json.provider.addressLabel ?? "");
        setServiceArea(json.provider.serviceArea ?? "");
        setOperatingHours(json.provider.operatingHours ?? "");
        setHourlyRateLabel(json.provider.hourlyRateLabel ?? "");
        setIsAvailable(json.provider.isAvailable ?? true);
      }
    } finally {
      setLoading(false);
    }
  }, [providerSession]);

  useEffect(() => {
    void load();
    if (!providerSession) return;
    const timer = setInterval(() => {
      void load();
    }, 12000);
    return () => clearInterval(timer);
  }, [load, providerSession]);

  const handleSave = async () => {
    if (!providerSession) return;
    safeHaptic();
    setSaving(true);
    setMsg(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/provider-portal/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-provider-id": providerSession.id,
          ...(providerSession.token
            ? { Authorization: `Bearer ${providerSession.token}` }
            : {}),
        },
        body: JSON.stringify({
          phoneLabel: phoneLabel.trim(),
          ...(addressLabel.trim() !== provider?.addressLabel
            ? { addressLabel: addressLabel.trim() }
            : {}),
          serviceArea: serviceArea.trim(),
          operatingHours: operatingHours.trim(),
          hourlyRateLabel: hourlyRateLabel.trim(),
          isAvailable,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(
          body.error?.message ?? "Could not update provider profile."
        );
      }
      setMsg("Provider profile updated.");
      await load();
    } catch (error) {
      setMsg(
        error instanceof Error
          ? error.message
          : "Could not update provider profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRespondTask = async (
    taskId: string,
    decision: "ACCEPTED" | "DECLINED"
  ) => {
    if (!providerSession) return;
    safeHaptic();
    const res = await fetch(
      `${API_BASE_URL}/api/provider-portal/tasks/${taskId}/respond`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-provider-id": providerSession.id,
          ...(providerSession.token
            ? { Authorization: `Bearer ${providerSession.token}` }
            : {}),
        },
        body: JSON.stringify({ decision }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (decision === "DECLINED") {
      setMsg(
        data?.fallbackProvider
          ? `Declined. Re-routed automatically to ${data.fallbackProvider.name}.`
          : "Declined. Marked for family review."
      );
    } else {
      setMsg("Booking accepted! You are now connected with the family.");
    }
    await load();
  };

  if (!providerSession) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Service Provider Portal</Text>
        <Text style={styles.sub}>
          Sign in as a Service Provider to manage bookings.
        </Text>
        <TouchableOpacity
          onPress={() => router.replace("/auth" as never)}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Go to Sign In</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (loading || !provider) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.heroCard}>
        <View style={styles.rowBetween}>
          <View style={styles.tag}>
            <Wrench size={13} color={COLORS.primary} />
            <Text style={styles.tagText}>{provider.serviceTag}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <TouchableOpacity
              onPress={() => {
                safeHaptic();
                void load();
              }}
              accessibilityLabel="Refresh provider dashboard"
            >
              <RefreshCw size={16} color="#D1FAE5" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                clearCustomAuth();
                router.replace("/");
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#D1FAE5" }}>
                Sign Out
              </Text>
            </TouchableOpacity>
          </View>
        </View>
        <Text style={styles.heroName}>{provider.name}</Text>
        <Text style={styles.heroSub}>{provider.addressLabel}</Text>
      </View>

      {msg && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{msg}</Text>
        </View>
      )}

      {/* Performance Insights Dashboard */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{insights.completedCount}</Text>
          <Text style={styles.kpiLabel}>Services Performed</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{insights.acceptedCount}</Text>
          <Text style={styles.kpiLabel}>Accepted Jobs</Text>
        </View>
        <View style={styles.kpiCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Text style={styles.kpiValue}>
              {insights.averageRating != null ? insights.averageRating : "New"}
            </Text>
            <Star size={15} color="#D97706" fill="#D97706" />
          </View>
          <Text style={styles.kpiLabel}>
            Rating ({insights.reviewCount} reviews)
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{insights.pendingCount}</Text>
          <Text style={styles.kpiLabel}>Pending Alerts</Text>
        </View>
      </View>

      {/* In-App Notification Inbox */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Bell size={16} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>In-App Notifications</Text>
          </View>
          {notifications.length > 0 && (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>
                {notifications.length} New
              </Text>
            </View>
          )}
        </View>
        {notifications.length === 0 ? (
          <Text style={styles.sub}>
            You are all caught up. New family service requests will appear here.
          </Text>
        ) : (
          notifications.map((n) => (
            <View key={n.id} style={styles.notifCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>
                  {n.requesterName} ({n.relationshipLabel})
                </Text>
                <Text style={styles.meta}>
                  {new Date(n.createdAt).toLocaleTimeString()}
                </Text>
              </View>
              <Text style={styles.sub}>{n.summary}</Text>
              <Text style={styles.meta}>
                {n.preferredTimeWindow ? `Window: ${n.preferredTimeWindow}` : "Flexible timing"}
                {n.distanceKm != null ? ` · ${n.distanceKm} km away` : ""}
              </Text>
              <View style={styles.actionRow}>
                <TouchableOpacity
                  onPress={() => handleRespondTask(n.taskId, "ACCEPTED")}
                  style={[styles.confirmBtn, { flex: 1 }]}
                >
                  <CheckCircle2 size={14} color="#FFFFFF" />
                  <Text style={styles.confirmText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleRespondTask(n.taskId, "DECLINED")}
                  style={[styles.rejectBtn, { flex: 1 }]}
                >
                  <XCircle size={14} color="#991B1B" />
                  <Text style={styles.rejectText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      {/* Ratings & Reviews */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Star size={16} color="#D97706" fill="#D97706" />
            <Text style={styles.sectionTitle}>Ratings &amp; Family Reviews</Text>
          </View>
          <Text style={styles.meta}>
            {insights.averageRating != null
              ? `${insights.averageRating} / 5 (${insights.reviewCount})`
              : "No ratings yet"}
          </Text>
        </View>
        {reviews.length === 0 ? (
          <Text style={styles.sub}>
            Completed bookings rated by families will appear here.
          </Text>
        ) : (
          reviews.map((r) => (
            <View key={r.id} style={styles.reviewCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>{r.authorName}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      size={12}
                      color={star <= r.rating ? "#D97706" : COLORS.border}
                      fill={star <= r.rating ? "#D97706" : "transparent"}
                    />
                  ))}
                </View>
              </View>
              {r.comment ? <Text style={styles.sub}>{r.comment}</Text> : null}
              <Text style={styles.meta}>
                {new Date(r.createdAt).toLocaleDateString()}
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Provider Profile &amp; Contact</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={styles.meta}>
              {isAvailable ? "Available" : "Busy"}
            </Text>
            <Switch
              value={isAvailable}
              onValueChange={setIsAvailable}
              trackColor={{ false: COLORS.borderStrong, true: COLORS.surfaceDark }}
              thumbColor={COLORS.surface}
            />
          </View>
        </View>
        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          value={phoneLabel}
          onChangeText={setPhoneLabel}
          style={styles.input}
        />
        <Text style={styles.label}>Service Address</Text>
        <TextInput
          value={addressLabel}
          onChangeText={setAddressLabel}
          placeholder="Landmark, city, state"
          style={styles.input}
        />
        {provider.latitude == null || provider.longitude == null ? (
          <Text style={styles.sub}>
            Map location needs verification. Edit the address and save to place your pin.
          </Text>
        ) : null}
        <Text style={styles.label}>Service Area</Text>
        <TextInput
          value={serviceArea}
          onChangeText={setServiceArea}
          style={styles.input}
        />
        <Text style={styles.label}>Operating Hours</Text>
        <TextInput
          value={operatingHours}
          onChangeText={setOperatingHours}
          style={styles.input}
        />
        <Text style={styles.label}>Standard Rate / Fee</Text>
        <TextInput
          value={hourlyRateLabel}
          onChangeText={setHourlyRateLabel}
          style={styles.input}
        />
        <TouchableOpacity
          disabled={saving}
          onPress={handleSave}
          style={styles.primaryBtn}
        >
          <Save size={15} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>
            {saving ? "Saving..." : "Save Profile"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          All Family Bookings ({provider.tasks.length})
        </Text>
        {provider.tasks.length === 0 ? (
          <Text style={styles.sub}>No bookings assigned yet.</Text>
        ) : (
          provider.tasks.map((t) => (
            <View key={t.id} style={styles.taskCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.label}>
                  {t.request.requesterProfile.displayName}
                </Text>
                <StatusPill status={t.providerStatus ?? t.status} />
              </View>
              <Text style={styles.sub}>
                {t.request.normalizedSummary ?? t.request.originalMessage}
              </Text>
              {t.providerDistanceKm != null && (
                <Text style={styles.meta}>
                  Distance from family: {t.providerDistanceKm} km
                </Text>
              )}
              {t.preferredTimeWindow && (
                <Text style={styles.meta}>Window: {t.preferredTimeWindow}</Text>
              )}
              {t.initialTemplate && (
                <View style={styles.templateBox}>
                  <Text style={styles.templateLabel}>
                    INITIAL REQUEST TEMPLATE
                  </Text>
                  <Text style={styles.templateText}>{t.initialTemplate}</Text>
                </View>
              )}
              {!t.smsConfirmedAt &&
              t.providerStatus !== "ACCEPTED" &&
              t.providerStatus !== "DECLINED" ? (
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    onPress={() => handleRespondTask(t.id, "ACCEPTED")}
                    style={[styles.confirmBtn, { flex: 1 }]}
                  >
                    <CheckCircle2 size={14} color="#FFFFFF" />
                    <Text style={styles.confirmText}>Accept &amp; Connect</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => handleRespondTask(t.id, "DECLINED")}
                    style={[styles.rejectBtn, { flex: 1 }]}
                  >
                    <XCircle size={14} color="#991B1B" />
                    <Text style={styles.rejectText}>
                      Reject (Auto-Fallback)
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : t.providerStatus === "DECLINED" ? (
                <Text style={styles.meta}>Declined (re-routed)</Text>
              ) : (
                <Text style={styles.confirmedText}>
                  Booking Accepted &amp; Connected ✓
                </Text>
              )}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 20,
    padding: 18,
    gap: 6,
    ...CARD_SHADOW,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tagText: { fontSize: 11, fontWeight: "700", color: COLORS.primary },
  heroName: { fontSize: 20, fontWeight: "700", color: "#FFFFFF", marginTop: 4 },
  heroSub: { fontSize: 12, color: "#D1FAE5" },
  toast: { backgroundColor: COLORS.emeraldBg, borderRadius: 12, padding: 10 },
  toastText: { fontSize: 12, fontWeight: "700", color: COLORS.emeraldInk },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiCard: {
    flexGrow: 1,
    flexBasis: "47%",
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 4,
    ...CARD_SHADOW,
  },
  kpiValue: { fontSize: 22, fontWeight: "800", color: COLORS.ink },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: COLORS.inkMuted },
  notifBadge: {
    backgroundColor: "#FEF3C7",
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  notifBadgeText: { fontSize: 11, fontWeight: "700", color: "#92400E" },
  notifCard: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.borderTint,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  reviewCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.ink },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  label: { fontSize: 12, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 12, color: COLORS.inkSecondary },
  meta: { fontSize: 11, color: COLORS.inkMuted },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.ink,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  taskCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  confirmBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  confirmText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  confirmedText: { fontSize: 12, fontWeight: "700", color: COLORS.emeraldInk },
  templateBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  templateLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.inkMuted,
    letterSpacing: 0.6,
  },
  templateText: { fontSize: 11, color: COLORS.inkSecondary, lineHeight: 16 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 4 },
  rejectBtn: {
    backgroundColor: "#FEE2E2",
    borderRadius: 10,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  rejectText: { color: "#991B1B", fontSize: 12, fontWeight: "700" },
});
