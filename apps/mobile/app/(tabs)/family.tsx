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
import { ArrowRight, ShieldCheck } from "lucide-react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic } from "@/components/PremiumUI";

interface MemberItem {
  id: string;
  displayName: string;
  relationshipLabel: string;
  preferredContactMethod: string;
  consents: Array<{ id: string; scope: string; status: string }>;
}

export default function FamilyTab() {
  const { persona } = usePersona();
  const router = useRouter();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<{ members: MemberItem[] }>(
        `/api/families/${DEFAULT_FAMILY_ID}/members`,
        persona.id
      );
      setMembers(res.members);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load members");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id]);

  useEffect(() => {
    setLoading(true);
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
      <Text style={styles.title}>Family &amp; Consents</Text>
      <Text style={styles.sub}>
        Manage scoped, revocable permissions for each family member.
      </Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
      ) : error ? (
        <View style={styles.card}>
          <Text style={{ fontSize: 13, color: COLORS.roseInk }}>{error}</Text>
          <TouchableOpacity
            onPress={() => {
              setLoading(true);
              void load();
            }}
            style={{
              alignSelf: "flex-start",
              backgroundColor: COLORS.primary,
              borderRadius: 10,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
              Retry
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        members.map((m) => {
          const activeCount = m.consents.filter(
            (c) => c.status === "GRANTED"
          ).length;
          return (
            <TouchableOpacity
              key={m.id}
              activeOpacity={0.85}
              onPress={() => {
                safeHaptic();
                router.push(`/family/${m.id}`);
              }}
              style={styles.card}
            >
              <View style={styles.topRow}>
                <View>
                  <Text style={styles.name}>{m.displayName}</Text>
                  <Text style={styles.role}>{m.relationshipLabel}</Text>
                </View>
                <View style={styles.badge}>
                  <ShieldCheck size={13} color={COLORS.primary} />
                  <Text style={styles.badgeText}>{activeCount} active</Text>
                </View>
              </View>
              <Text style={styles.contact}>
                Preferred: {m.preferredContactMethod}
              </Text>
              <View style={styles.footer}>
                <Text style={styles.link}>Inspect &amp; manage consents</Text>
                <ArrowRight size={14} color={COLORS.primary} />
              </View>
            </TouchableOpacity>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.inkMuted, marginBottom: 4 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  name: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  role: { fontSize: 12, color: COLORS.inkMuted, marginTop: 2 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: "700", color: COLORS.primary },
  contact: { fontSize: 12, color: COLORS.inkSecondary },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1EDE4",
  },
  link: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
});

