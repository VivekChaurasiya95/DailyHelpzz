import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";

interface ActivityItem {
  id: string;
  eventType: string;
  summary: string;
  createdAt: string;
  actor: { displayName: string } | null;
}

export default function ActivityTab() {
  const { persona } = usePersona();
  const [events, setEvents] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ events: ActivityItem[] }>(
      `/api/families/${DEFAULT_FAMILY_ID}/activity`,
      persona.id
    )
      .then((res) => setEvents(res.events))
      .finally(() => setLoading(false));
  }, [persona.id]);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Activity &amp; Audit</Text>
      <Text style={styles.sub}>
        Chronological record of consents, plans, approvals, and tasks.
      </Text>

      {loading ? (
        <ActivityIndicator color={COLORS.primary} style={{ marginTop: 24 }} />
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
});

