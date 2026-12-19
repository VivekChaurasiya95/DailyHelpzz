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
import {
  ArrowRight,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic, StatusPill } from "@/components/PremiumUI";

interface FamilyDashboardData {
  id: string;
  name: string;
  profiles: Array<{
    id: string;
    displayName: string;
    relationshipLabel: string;
    consents: Array<{ id: string; scope: string; status: string }>;
  }>;
  requests: Array<{
    id: string;
    category: string;
    originalMessage: string;
    normalizedSummary: string | null;
    status: string;
    createdAt: string;
    requesterProfile: { displayName: string };
    tasks?: Array<{
      id: string;
      type: string;
      status: string;
      assignedToUser: { id: string; displayName: string } | null;
    }>;
  }>;
  activityEvents: Array<{
    id: string;
    eventType: string;
    summary: string;
    createdAt: string;
  }>;
}

const DIGEST_TYPES = new Set([
  "PLAN_APPROVED",
  "TASK_CLAIMED",
  "TASK_REASSIGNED",
  "TASK_COMPLETED",
]);

export default function HomeScreen() {
  const { persona } = usePersona();
  const router = useRouter();
  const [data, setData] = useState<FamilyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taskBusyId, setTaskBusyId] = useState<string | null>(null);

  const handleTaskAction = async (
    taskId: string,
    action: "claim" | "complete"
  ) => {
    safeHaptic();
    setTaskBusyId(taskId);
    try {
      await apiFetch(`/api/coordination-tasks/${taskId}/${action}`, persona.id, {
        method: "POST",
        body: "{}",
      });
      await load();
    } finally {
      setTaskBusyId(null);
    }
  };

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<FamilyDashboardData>(
        `/api/families/${DEFAULT_FAMILY_ID}`,
        persona.id
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach API");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  if (loading && !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.mutedText}>Loading {persona.shortName}’s family space...</Text>
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={styles.center}>
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Connection Issue</Text>
          <Text style={styles.errorBody}>
            {error ?? "Could not load family data."} Make sure the DailyHelpz API
            is running on port 3001.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              setLoading(true);
              void load();
            }}
          >
            <Text style={styles.primaryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const digestEvents = data.activityEvents
    .filter((e) => DIGEST_TYPES.has(e.eventType))
    .slice(0, 2);

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load();
          }}
          tintColor={COLORS.primary}
        />
      }
    >
      {/* Hero Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroBadge}>
          <ShieldCheck size={14} color="#D1FAE5" />
          <Text style={styles.heroBadgeText}>Consent-First Care Circle</Text>
        </View>
        <Text style={styles.heroTitle}>{data.name}</Text>
        <Text style={styles.heroSub}>
          Coordinate help, review plans, and keep everyone informed with clear
          approvals.
        </Text>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            safeHaptic();
            router.push("/requests/new");
          }}
          style={styles.heroCta}
        >
          <PlusCircle size={18} color={COLORS.primary} />
          <Text style={styles.heroCtaText}>Request Assistance</Text>
        </TouchableOpacity>
      </View>

      {/* Needs Your Approval Callout */}
      {data.requests.some((r) => r.status === "AWAITING_APPROVAL") && (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            safeHaptic();
            const pending = data.requests.find(
              (r) => r.status === "AWAITING_APPROVAL"
            );
            if (pending) router.push(`/requests/${pending.id}`);
          }}
          style={{
            backgroundColor: COLORS.amberBg,
            borderRadius: 16,
            padding: 14,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: "700", color: COLORS.amberInk }}>
            NEEDS YOUR APPROVAL
          </Text>
          <Text style={{ fontSize: 13, fontWeight: "600", color: COLORS.amberInk }}>
            {
              data.requests.filter((r) => r.status === "AWAITING_APPROVAL")
                .length
            }{" "}
            assistance plan(s) awaiting review →
          </Text>
        </TouchableOpacity>
      )}

      {/* Active Care Tasks — Who Can Help? */}
      {(() => {
        const activeTasks = data.requests.flatMap((req) =>
          (req.tasks ?? [])
            .filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS")
            .map((t) => ({
              ...t,
              requestId: req.id,
              requesterName: req.requesterProfile.displayName,
            }))
        );
        if (activeTasks.length === 0) return null;
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Active Care Tasks</Text>
            {activeTasks.map((task) => (
              <View key={task.id} style={styles.requestCard}>
                <TouchableOpacity
                  onPress={() => router.push(`/requests/${task.requestId}`)}
                >
                  <Text style={styles.requestSummary}>
                    {task.type.replace(/_/g, " ")} for {task.requesterName}
                  </Text>
                  <Text style={styles.requestMeta}>
                    Assigned:{" "}
                    {task.assignedToUser?.displayName ?? "Unclaimed"}
                  </Text>
                </TouchableOpacity>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                  <TouchableOpacity
                    disabled={taskBusyId === task.id}
                    onPress={() => handleTaskAction(task.id, "claim")}
                    style={{
                      flex: 1,
                      borderWidth: 1,
                      borderColor: COLORS.border,
                      borderRadius: 10,
                      paddingVertical: 8,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "600", color: COLORS.ink }}>
                      Claim as {persona.shortName}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={taskBusyId === task.id}
                    onPress={() => handleTaskAction(task.id, "complete")}
                    style={{
                      flex: 1,
                      backgroundColor: COLORS.primary,
                      borderRadius: 10,
                      paddingVertical: 8,
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                      Complete
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        );
      })()}

      {/* Latest Family Updates Digest (F3) */}
      {digestEvents.length > 0 && (
        <View style={styles.digestCard}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Sparkles size={14} color={COLORS.primary} />
              <Text style={styles.digestLabel}>LATEST FAMILY UPDATES</Text>
            </View>
            <TouchableOpacity onPress={() => router.push("/activity")}>
              <Text style={styles.linkText}>All</Text>
            </TouchableOpacity>
          </View>
          {digestEvents.map((ev) => (
            <Text key={ev.id} style={styles.digestItem}>
              • {ev.summary}
            </Text>
          ))}
        </View>
      )}

      {/* Care Circle Horizontal Strip */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Family Care Circle</Text>
          <TouchableOpacity onPress={() => router.push("/family")}>
            <Text style={styles.linkText}>Permissions</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12 }}
        >
          {data.profiles.map((member) => (
            <TouchableOpacity
              key={member.id}
              activeOpacity={0.85}
              onPress={() => {
                safeHaptic();
                router.push(`/family/${member.id}`);
              }}
              style={styles.memberCard}
            >
              <Text style={styles.memberName}>{member.displayName}</Text>
              <Text style={styles.memberRole}>{member.relationshipLabel}</Text>
              <View style={styles.memberFooter}>
                <Text style={styles.consentCount}>
                  {member.consents.length} active consent
                  {member.consents.length === 1 ? "" : "s"}
                </Text>
                <ArrowRight size={14} color={COLORS.primary} />
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Open Assistance Requests */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Assistance Requests</Text>
          <TouchableOpacity onPress={() => router.push("/requests")}>
            <Text style={styles.linkText}>View all</Text>
          </TouchableOpacity>
        </View>

        {data.requests.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.mutedText}>
              No assistance requests yet. Tap “Request Assistance” above to start.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {data.requests.slice(0, 4).map((req) => (
              <TouchableOpacity
                key={req.id}
                activeOpacity={0.85}
                onPress={() => {
                  safeHaptic();
                  router.push(`/requests/${req.id}`);
                }}
                style={styles.requestCard}
              >
                <View style={styles.requestTop}>
                  <Text style={styles.requestMeta}>
                    {req.requesterProfile.displayName}
                  </Text>
                  <StatusPill status={req.status} />
                </View>
                <Text style={styles.requestSummary} numberOfLines={2}>
                  {req.normalizedSummary ?? req.originalMessage}
                </Text>
                <Text style={styles.requestLink}>Open plan &amp; timeline →</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 20,
    paddingBottom: 32,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  mutedText: {
    fontSize: 13,
    color: COLORS.inkMuted,
    textAlign: "center",
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 24,
    padding: 22,
    gap: 10,
    ...CARD_SHADOW,
  },
  heroBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  heroBadgeText: {
    color: "#ECFDF5",
    fontSize: 11,
    fontWeight: "600",
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: -0.4,
    marginTop: 2,
  },
  heroSub: {
    fontSize: 13,
    color: "#D1FAE5",
    lineHeight: 19,
  },
  heroCta: {
    marginTop: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  heroCtaText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "700",
  },
  digestCard: {
    backgroundColor: COLORS.surfaceTint,
    borderColor: COLORS.borderTint,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  digestLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
    letterSpacing: 0.6,
  },
  digestItem: {
    fontSize: 13,
    color: COLORS.ink,
    lineHeight: 18,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  linkText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.primary,
  },
  memberCard: {
    width: 195,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    justifyContent: "space-between",
    gap: 12,
    ...CARD_SHADOW,
  },
  memberName: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.ink,
  },
  memberRole: {
    fontSize: 12,
    color: COLORS.inkMuted,
    marginTop: 2,
  },
  memberFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1EDE4",
  },
  consentCount: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.inkSecondary,
  },
  requestCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
    ...CARD_SHADOW,
  },
  requestTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  requestMeta: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.inkMuted,
  },
  requestSummary: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.ink,
    lineHeight: 20,
  },
  requestLink: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primary,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
  },
  errorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.roseBg,
    padding: 20,
    gap: 10,
    width: "100%",
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.roseInk,
  },
  errorBody: {
    fontSize: 13,
    color: COLORS.inkSecondary,
    lineHeight: 19,
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },
});

