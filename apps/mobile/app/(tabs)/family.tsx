import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, ShieldCheck } from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import {
  COLORS,
  DARK_SHADOW,
  ICON_STROKE,
  RADII,
  SOFT_SHADOW,
  SPACE,
  TYPE,
} from "@/theme";
import { ScreenHeader, safeHaptic } from "@/components/PremiumUI";
import { WavePattern } from "@/components/WavePattern";

interface MemberItem {
  id: string;
  displayName: string;
  relationshipLabel: string;
  preferredContactMethod: string;
  consents: Array<{ id: string; scope: string; status: string }>;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function FamilyTab() {
  const { persona, familyId } = usePersona();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id || !familyId) {
      setMembers([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiFetch<{ members: MemberItem[] }>(
        `/api/families/${familyId}/members`,
        persona.id
      );
      setMembers(res.members);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load members");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id, familyId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const totalActiveConsents = members.reduce(
    (sum, m) => sum + m.consents.filter((c) => c.status === "GRANTED").length,
    0
  );

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, SPACE.sm) }]}>
      <StatusBar style="dark" />
      <ScreenHeader eyebrow="Permissions and privacy" title="Family" />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={COLORS.ink}
          />
        }
      >
        <View style={styles.summaryCard}>
          <WavePattern variant="card" opacity={0.08} />
          <View style={styles.summaryTop}>
            <View style={styles.summaryIconWrap}>
              <ShieldCheck
                size={18}
                color={COLORS.ink}
                strokeWidth={ICON_STROKE}
              />
            </View>
            <Text style={styles.summaryBadge}>Consent-first</Text>
          </View>
          <Text style={styles.summaryTitle}>
            {members.length} care circle member{members.length === 1 ? "" : "s"}
          </Text>
          <Text style={styles.summarySub}>
            {totalActiveConsents} active scoped permission
            {totalActiveConsents === 1 ? "" : "s"} across your circle.
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator
            color={COLORS.surfaceDark}
            style={{ marginTop: SPACE.xxl }}
          />
        ) : error ? (
          <View style={styles.card}>
            <Text style={{ fontSize: 13, color: COLORS.roseInk }}>{error}</Text>
            <Pressable
              onPress={() => {
                setLoading(true);
                void load();
              }}
              style={styles.darkBtn}
            >
              <Text style={styles.darkBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          members.map((m) => {
            const activeCount = m.consents.filter(
              (c) => c.status === "GRANTED"
            ).length;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  safeHaptic();
                  router.push(`/family/${m.id}`);
                }}
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rowTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {getInitials(m.displayName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.name}>{m.displayName}</Text>
                    <Text style={styles.role}>{m.relationshipLabel}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{activeCount} active</Text>
                  </View>
                </View>

                <View style={styles.footer}>
                  <Text style={styles.contact}>
                    Preferred: {m.preferredContactMethod}
                  </Text>
                  <View style={styles.manageRow}>
                    <Text style={styles.manageText}>Consents</Text>
                    <ChevronRight
                      size={14}
                      color={COLORS.inkSecondary}
                      strokeWidth={ICON_STROKE}
                    />
                  </View>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  container: {
    paddingHorizontal: SPACE.xl,
    gap: SPACE.md,
    paddingBottom: SPACE.section,
  },
  summaryCard: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.xl,
    padding: SPACE.xl,
    gap: SPACE.sm,
    overflow: "hidden",
    marginBottom: SPACE.xs,
    ...DARK_SHADOW,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACE.xs,
  },
  summaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryBadge: {
    fontSize: 11,
    fontWeight: "500",
    color: COLORS.inkOnDarkMuted,
    backgroundColor: "rgba(250, 249, 246, 0.1)",
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADII.pill,
  },
  summaryTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "600",
    color: COLORS.inkOnDark,
    letterSpacing: -0.3,
    ...TYPE.numeric,
  },
  summarySub: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "400",
    color: COLORS.inkOnDarkMuted,
    ...TYPE.numeric,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.lg,
    gap: SPACE.md,
    ...SOFT_SHADOW,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.avatarNeutral,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  name: { ...TYPE.title },
  role: { ...TYPE.meta },
  badge: {
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "500",
    color: COLORS.inkSecondary,
    ...TYPE.numeric,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: SPACE.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  contact: { ...TYPE.meta },
  manageRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  manageText: { ...TYPE.label, color: COLORS.ink },
  darkBtn: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
  },
  darkBtnText: { fontSize: 12, fontWeight: "500", color: COLORS.inkOnDark },
});
