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
import { DEMO_MEMBER_FILTERS } from "@dailyhelpz/shared";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";

interface ActivityItem {
  id: string;
  eventType: string;
  summary: string;
  createdAt: string;
  actor: { displayName: string } | null;
}

interface RequestOption {
  id: string;
  normalizedSummary: string | null;
  originalMessage: string;
}

const MEMBER_FILTERS = DEMO_MEMBER_FILTERS;

export default function ActivityTab() {
  const { persona } = usePersona();
  const [events, setEvents] = useState<ActivityItem[]>([]);
  const [requests, setRequests] = useState<RequestOption[]>([]);
  const [memberFilter, setMemberFilter] = useState("");
  const [requestFilter, setRequestFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const params = new URLSearchParams();
      if (memberFilter) params.set("memberUserId", memberFilter);
      if (requestFilter) params.set("requestId", requestFilter);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const [activityRes, familyRes] = await Promise.all([
        apiFetch<{ events: ActivityItem[] }>(
          `/api/families/${DEFAULT_FAMILY_ID}/activity${qs}`,
          persona.id
        ),
        apiFetch<{ requests: RequestOption[] }>(
          `/api/families/${DEFAULT_FAMILY_ID}`,
          persona.id
        ),
      ]);
      setEvents(activityRes.events);
      setRequests(familyRes.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id, memberFilter, requestFilter]);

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
      <Text style={styles.title}>Activity &amp; Audit</Text>
      <Text style={styles.sub}>
        Chronological record of consents, plans, approvals, and tasks.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {MEMBER_FILTERS.map((opt) => {
          const active = memberFilter === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => setMemberFilter(opt.value)}
              style={[styles.filterChip, active && styles.filterChipActive]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                ]}
              >
                {opt.shortLabel}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {requests.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setRequestFilter("")}
            style={[
              styles.filterChip,
              requestFilter === "" && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterChipText,
                requestFilter === "" && styles.filterChipTextActive,
              ]}
            >
              All requests
            </Text>
          </TouchableOpacity>
          {requests.map((r) => {
            const active = requestFilter === r.id;
            const label = (r.normalizedSummary ?? r.originalMessage).slice(
              0,
              24
            );
            return (
              <TouchableOpacity
                key={r.id}
                onPress={() => setRequestFilter(r.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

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
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : events.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.sub}>No activity events for this filter.</Text>
        </View>
      ) : (
        events.map((ev) => (
          <View key={ev.id} style={styles.card}>
            <View style={styles.topRow}>
              <Text style={styles.eventType}>{ev.eventType}</Text>
              <Text style={styles.time}>
                {new Date(ev.createdAt).toLocaleTimeString()}
              </Text>
            </View>
            <Text style={styles.summary}>{ev.summary}</Text>
            <Text style={styles.actor}>
              Actor: {ev.actor?.displayName ?? "System"}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10, paddingBottom: 32 },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.inkMuted, marginBottom: 4 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
    ...CARD_SHADOW,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eventType: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  time: { fontSize: 11, color: COLORS.inkMuted },
  summary: { fontSize: 13, fontWeight: "500", color: COLORS.ink, lineHeight: 18 },
  actor: { fontSize: 11, color: COLORS.inkMuted },
  filterRow: { flexDirection: "row", gap: 8, paddingBottom: 4 },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: { fontSize: 12, fontWeight: "600", color: COLORS.inkMuted },
  filterChipTextActive: { color: "#FFFFFF" },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  retryBtnText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
});

