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

export default function RequestsTab() {
  const { persona } = usePersona();
  const router = useRouter();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ requests: RequestItem[] }>(
        `/api/families/${DEFAULT_FAMILY_ID}`,
        persona.id
      );
      setRequests(res.requests);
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

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
      ) : requests.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.sub}>No assistance requests yet.</Text>
        </View>
      ) : (
        requests.map((req) => (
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

