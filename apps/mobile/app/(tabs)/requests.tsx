import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Plus } from "lucide-react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic, StatusPill } from "@/components/PremiumUI";

interface RequestItem {
  id: string;
  category: string;
  originalMessage: string;
  normalizedSummary: string | null;
  status: string;
  createdAt: string;
  requesterProfile: { displayName: string };
}

const STATUS_FILTERS = [
  { label: "All", value: "ALL" },
  { label: "Needs Approval", value: "AWAITING_APPROVAL" },
  { label: "In Progress", value: "IN_PROGRESS" },
  { label: "Completed", value: "COMPLETED" },
];

export default function RequestsTab() {
  const { persona } = usePersona();
  const router = useRouter();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<{ requests: RequestItem[] }>(
        `/api/families/${DEFAULT_FAMILY_ID}`,
        persona.id
      );
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load();
          }}
        />
      }
    >
      <View style={styles.topRow}>
        <View>
          <Text style={styles.title}>Requests</Text>
          <Text style={styles.sub}>Track every plan, approval &amp; task</Text>
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => {
            safeHaptic();
            router.push("/requests/new");
          }}
        >
          <Plus size={16} color="#FFFFFF" />
          <Text style={styles.addBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexDirection: "row", gap: 8, paddingBottom: 4 }}
      >
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <TouchableOpacity
              key={f.value}
              onPress={() => setStatusFilter(f.value)}
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: active ? COLORS.primary : COLORS.border,
                backgroundColor: active ? COLORS.primary : COLORS.surface,
                paddingHorizontal: 12,
                paddingVertical: 6,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "600",
                  color: active ? "#FFFFFF" : COLORS.inkMuted,
                }}
              >
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
      ) : error ? (
        <View style={styles.emptyCard}>
          <Text style={{ fontSize: 13, color: COLORS.roseInk, marginBottom: 10 }}>
            {error}
          </Text>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => {
              setLoading(true);
              void load();
            }}
          >
            <Text style={styles.addBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : requests.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.sub}>No assistance requests yet.</Text>
        </View>
      ) : (
        requests
          .filter(
            (req) => statusFilter === "ALL" || req.status === statusFilter
          )
          .map((req) => (
          <TouchableOpacity
            key={req.id}
            activeOpacity={0.85}
            onPress={() => {
              safeHaptic();
              router.push(`/requests/${req.id}`);
            }}
            style={styles.card}
          >
            <View style={styles.cardTop}>
              <Text style={styles.meta}>
                {req.requesterProfile.displayName} · {req.category}
              </Text>
              <StatusPill status={req.status} />
            </View>
            <Text style={styles.summary}>
              {req.normalizedSummary ?? req.originalMessage}
            </Text>
            <Text style={styles.date}>
              {new Date(req.createdAt).toLocaleString()}
            </Text>
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.inkMuted },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  addBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
    ...CARD_SHADOW,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  meta: { fontSize: 11, fontWeight: "600", color: COLORS.inkMuted, flex: 1 },
  summary: { fontSize: 15, fontWeight: "600", color: COLORS.ink },
  date: { fontSize: 11, color: COLORS.inkMuted },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 24,
    alignItems: "center",
  },
});

