import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, Plus, Search, X } from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import {
  COLORS,
  ICON_STROKE,
  RADII,
  SOFT_SHADOW,
  SPACE,
  TYPE,
} from "@/theme";
import { ScreenHeader, safeHaptic, StatusPill } from "@/components/PremiumUI";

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
  { label: "Needs review", value: "AWAITING_APPROVAL" },
  { label: "In progress", value: "IN_PROGRESS" },
  { label: "Completed", value: "COMPLETED" },
];

function formatCategory(cat: string): string {
  return cat
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

export default function RequestsTab() {
  const { persona, familyId } = usePersona();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id || !familyId) {
      setRequests([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiFetch<{ requests: RequestItem[] }>(
        `/api/families/${familyId}`,
        persona.id
      );
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id, familyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== "ALL" && req.status !== statusFilter) return false;
      if (!q) return true;
      return `${req.normalizedSummary ?? ""} ${req.originalMessage} ${req.category} ${req.requesterProfile.displayName}`
        .toLowerCase()
        .includes(q);
    });
  }, [requests, statusFilter, query]);

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, SPACE.sm) }]}>
      <StatusBar style="dark" />
      <ScreenHeader
        eyebrow="Care coordination"
        title="Requests"
        rightSlot={
          <Pressable
            onPress={() => {
              safeHaptic();
              router.push("/requests/new");
            }}
            accessibilityRole="button"
            accessibilityLabel="New request"
            style={({ pressed }) => [
              styles.newIconBtn,
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
          >
            <Plus size={18} color={COLORS.inkOnDark} strokeWidth={ICON_STROKE} />
          </Pressable>
        }
      />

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
        <View style={styles.searchBar}>
          <Search size={18} color={COLORS.inkMuted} strokeWidth={ICON_STROKE} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search requests"
            placeholderTextColor={COLORS.inkMuted}
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery("")}>
              <X size={16} color={COLORS.inkMuted} strokeWidth={ICON_STROKE} />
            </Pressable>
          )}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value;
            return (
              <Pressable
                key={f.value}
                onPress={() => {
                  safeHaptic();
                  setStatusFilter(f.value);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator
            color={COLORS.surfaceDark}
            style={{ marginTop: SPACE.section }}
          />
        ) : error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              style={styles.darkBtn}
              onPress={() => {
                setLoading(true);
                void load();
              }}
            >
              <Text style={styles.darkBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : filtered.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No matching requests</Text>
            <Text style={styles.emptySub}>
              Use the + button to start a new consent-first assistance request.
            </Text>
          </View>
        ) : (
          filtered.map((req) => (
            <Pressable
              key={req.id}
              onPress={() => {
                safeHaptic();
                router.push(`/requests/${req.id}`);
              }}
              style={({ pressed }) => [
                styles.card,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.cardTop}>
                <Text style={styles.meta} numberOfLines={1}>
                  {req.requesterProfile.displayName} ·{" "}
                  {formatCategory(req.category)}
                </Text>
                <StatusPill status={req.status} />
              </View>
              <Text style={styles.summary}>
                {req.normalizedSummary ?? req.originalMessage}
              </Text>
              <View style={styles.cardFooter}>
                <Text style={styles.date}>
                  {new Date(req.createdAt).toLocaleString()}
                </Text>
                <ChevronRight
                  size={16}
                  color={COLORS.inkMuted}
                  strokeWidth={ICON_STROKE}
                />
              </View>
            </Pressable>
          ))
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
  newIconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceDark,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACE.lg,
    height: 48,
    gap: SPACE.sm,
  },
  searchInput: {
    flex: 1,
    ...TYPE.body,
    paddingVertical: 0,
  },
  filterRow: { flexDirection: "row", gap: SPACE.sm, paddingBottom: SPACE.xs },
  chip: {
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
  },
  chipActive: {
    backgroundColor: COLORS.surfaceDark,
    borderColor: COLORS.surfaceDark,
  },
  chipText: { ...TYPE.label },
  chipTextActive: { color: COLORS.inkOnDark },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.lg,
    gap: SPACE.sm,
    ...SOFT_SHADOW,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACE.sm,
  },
  meta: {
    ...TYPE.meta,
    flex: 1,
  },
  summary: {
    ...TYPE.title,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: SPACE.xs,
  },
  date: {
    ...TYPE.meta,
    ...TYPE.numeric,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.roseInk,
    marginBottom: SPACE.sm,
  },
  emptyCard: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.lg,
    padding: SPACE.xxl,
    alignItems: "center",
    gap: SPACE.xs,
  },
  emptyTitle: { ...TYPE.title },
  emptySub: {
    ...TYPE.bodyMuted,
    textAlign: "center",
  },
  darkBtn: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
  },
  darkBtnText: {
    color: COLORS.inkOnDark,
    fontSize: 13,
    fontWeight: "500",
  },
});
