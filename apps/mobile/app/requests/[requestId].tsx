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
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import {
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  XCircle,
} from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic, StatusPill } from "@/components/PremiumUI";

interface PlanStep {
  type: string;
  title: string;
  description: string;
  requiresApproval: boolean;
}

interface RequestDetail {
  request: {
    id: string;
    category: string;
    originalMessage: string;
    normalizedSummary: string | null;
    urgencyLabel: string;
    status: string;
    requesterProfile: {
      id: string;
      displayName: string;
      relationshipLabel: string;
    };
    plans: Array<{
      id: string;
      version: number;
      summary: string;
      steps: PlanStep[];
      contextReferences: Array<{ scope: string; label: string }>;
      safetyNote: string;
      approval: {
        id: string;
        decision: string;
      } | null;
    }>;
    tasks: Array<{
      id: string;
      type: string;
      status: string;
      preferredTimeWindow: string | null;
      needsTransport: boolean;
      externalReference: string | null;
      assignedToUser: { displayName: string } | null;
      selectedProvider: { name: string; isDemoData: boolean } | null;
    }>;
    activityEvents: Array<{
      id: string;
      eventType: string;
      summary: string;
      createdAt: string;
      actor: { displayName: string } | null;
    }>;
  };
  providers: Array<{
    id: string;
    name: string;
    addressLabel: string;
    availabilityLabel: string;
  }>;
}

export default function RequestDetailScreen() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  const router = useRouter();
  const { persona } = usePersona();
  const [data, setData] = useState<RequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedProviderId, setSelectedProviderId] = useState(
    "prov_greenwood_clinic"
  );
  const [preferredTimeWindow, setPreferredTimeWindow] = useState(
    "Tomorrow, 9:30 AM - 11:00 AM"
  );
  const [needsTransport, setNeedsTransport] = useState(true);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiFetch<RequestDetail>(
        `/api/assistance-requests/${requestId}`,
        persona.id
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load request");
    } finally {
      setLoading(false);
    }
  }, [requestId, persona.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (fn: () => Promise<unknown>) => {
    safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error ?? "Request not found"}</Text>
      </View>
    );
  }

  const { request, providers } = data;
  const plan = request.plans[0];
  const showProviders = plan?.steps.some(
    (s) => s.type === "SHOW_PROVIDER_OPTIONS"
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Header Summary Card */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.meta}>
            {request.requesterProfile.displayName} ·{" "}
            {request.requesterProfile.relationshipLabel}
          </Text>
          <StatusPill status={request.status} />
        </View>
        <Text style={styles.title}>
          {request.normalizedSummary ?? request.originalMessage}
        </Text>
        <View style={styles.quoteBox}>
          <Text style={styles.quoteLabel}>Original request</Text>
          <Text style={styles.quoteText}>“{request.originalMessage}”</Text>
        </View>
        <Text style={styles.meta}>
          Intent: {request.category} · Advisory urgency: {request.urgencyLabel}
        </Text>
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Proposed Plan */}
      {plan && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>
              Proposed Plan (v{plan.version})
            </Text>
            <Text style={styles.meta}>
              {plan.approval
                ? `Decision: ${plan.approval.decision}`
                : "Awaiting approval"}
            </Text>
          </View>

          <View style={styles.contextBox}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={14} color={COLORS.primary} />
              <Text style={styles.contextTitle}>Consented context used</Text>
            </View>
            {plan.contextReferences.map((ctx, i) => (
              <Text key={i} style={styles.contextItem}>
                • {ctx.scope}: {ctx.label}
              </Text>
            ))}
          </View>

          <View style={{ gap: 8 }}>
            {plan.steps.map((s, idx) => (
              <View key={idx} style={styles.stepCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>{s.title}</Text>
                  <Text style={styles.stepDesc}>{s.description}</Text>
                </View>
                <StatusPill
                  status={s.requiresApproval ? "AWAITING_APPROVAL" : "PLAN_READY"}
                />
              </View>
            ))}
          </View>

          <View style={styles.safetyBox}>
            <Info size={14} color={COLORS.blueInk} />
            <Text style={styles.safetyText}>{plan.safetyNote}</Text>
          </View>

          {/* Approval Review Panel */}
          {!plan.approval && (
            <View style={styles.approvalBox}>
              <Text style={styles.approvalTitle}>
                Approval Review — Confirm before coordinating
              </Text>

              {showProviders && (
                <View style={{ gap: 8 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.label}>Select clinic / partner</Text>
                    <View style={styles.demoTag}>
                      <Text style={styles.demoTagText}>Demo data</Text>
                    </View>
                  </View>
                  {providers.map((p) => {
                    const active = selectedProviderId === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        onPress={() => {
                          safeHaptic();
                          setSelectedProviderId(p.id);
                        }}
                        style={[
                          styles.providerCard,
                          active && styles.providerCardActive,
                        ]}
                      >
                        <Text style={styles.providerName}>{p.name}</Text>
                        <Text style={styles.providerSub}>{p.addressLabel}</Text>
                        <Text style={styles.providerAvail}>
                          {p.availabilityLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={styles.label}>Preferred time window</Text>
              <TextInput
                value={preferredTimeWindow}
                onChangeText={setPreferredTimeWindow}
                style={styles.input}
              />

              <View style={styles.rowBetween}>
                <Text style={styles.label}>Include transport coordination</Text>
                <Switch
                  value={needsTransport}
                  onValueChange={setNeedsTransport}
                  trackColor={{ true: COLORS.primary }}
                />
              </View>

              {error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                  {error.includes("CONTACT_COORDINATION") && (
                    <TouchableOpacity
                      onPress={() =>
                        router.push(`/family/${request.requesterProfile.id}`)
                      }
                      style={{ marginTop: 6 }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: COLORS.primary,
                        }}
                      >
                        Grant consent in {request.requesterProfile.displayName}’s profile →
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                <TouchableOpacity
                  disabled={busy}
                  onPress={() =>
                    runAction(() =>
                      apiFetch(`/api/plans/${plan.id}/approve`, persona.id, {
                        method: "POST",
                        body: JSON.stringify({
                          selectedProviderId,
                          preferredTimeWindow,
                          needsTransport,
                        }),
                      })
                    )
                  }
                  style={styles.approveBtn}
                >
                  <CheckCircle2 size={16} color="#FFFFFF" />
                  <Text style={styles.approveBtnText}>Approve &amp; Coordinate</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={busy}
                  onPress={() =>
                    runAction(() =>
                      apiFetch(`/api/plans/${plan.id}/reject`, persona.id, {
                        method: "POST",
                        body: JSON.stringify({ reason: "Declined on mobile" }),
                      })
                    )
                  }
                  style={styles.declineBtn}
                >
                  <XCircle size={16} color={COLORS.inkSecondary} />
                  <Text style={styles.declineBtnText}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Coordination Tasks (with Claim & Backup Reassign) */}
      {request.tasks.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Coordination Tasks</Text>
          {request.tasks.map((t) => (
            <View key={t.id} style={styles.taskCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.stepTitle}>
                  {t.type.replace(/_/g, " ")}
                </Text>
                <StatusPill status={t.status} />
              </View>
              <Text style={styles.meta}>
                Assigned to: {t.assignedToUser?.displayName ?? "Coordinator"} ·{" "}
                {t.externalReference}
              </Text>
              {t.selectedProvider && (
                <Text style={styles.meta}>
                  Provider: {t.selectedProvider.name} (
                  {t.selectedProvider.isDemoData ? "Demo data" : "Verified"})
                </Text>
              )}
              {t.status !== "COMPLETED" && (
                <View style={styles.taskActions}>
                  <TouchableOpacity
                    disabled={busy}
                    onPress={() =>
                      runAction(() =>
                        apiFetch(
                          `/api/coordination-tasks/${t.id}/claim`,
                          persona.id,
                          { method: "POST", body: "{}" }
                        )
                      )
                    }
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>
                      Claim as {persona.shortName}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={busy}
                    onPress={() =>
                      runAction(() =>
                        apiFetch(
                          `/api/coordination-tasks/${t.id}/reassign`,
                          persona.id,
                          {
                            method: "POST",
                            body: JSON.stringify({
                              assigneeUserId: "user_priya",
                              reason: "Backup contact coordination",
                            }),
                          }
                        )
                      )
                    }
                    style={styles.secondaryBtn}
                  >
                    <Text style={styles.secondaryBtnText}>Backup: Priya</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={busy}
                    onPress={() =>
                      runAction(() =>
                        apiFetch(
                          `/api/coordination-tasks/${t.id}/complete`,
                          persona.id,
                          { method: "POST", body: "{}" }
                        )
                      )
                    }
                    style={styles.completeBtn}
                  >
                    <Text style={styles.completeBtnText}>Complete</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Timeline */}
      <View style={styles.card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Clock size={15} color={COLORS.primary} />
          <Text style={styles.sectionTitle}>Request Timeline</Text>
        </View>
        {request.activityEvents.map((ev) => (
          <View key={ev.id} style={styles.timelineRow}>
            <Text style={styles.timelineSummary}>{ev.summary}</Text>
            <Text style={styles.meta}>
              {ev.actor?.displayName ?? "System"} ·{" "}
              {new Date(ev.createdAt).toLocaleTimeString()}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  meta: { fontSize: 12, color: COLORS.inkMuted },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.ink, lineHeight: 24 },
  sectionTitle: { fontSize: 15, fontWeight: "700", color: COLORS.ink },
  quoteBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  quoteLabel: { fontSize: 11, fontWeight: "600", color: COLORS.inkMuted },
  quoteText: { fontSize: 13, color: COLORS.ink },
  contextBox: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  contextTitle: { fontSize: 12, fontWeight: "700", color: COLORS.primary },
  contextItem: { fontSize: 12, color: COLORS.inkSecondary },
  stepCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
  },
  stepTitle: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  stepDesc: { fontSize: 12, color: COLORS.inkSecondary, marginTop: 2 },
  safetyBox: {
    flexDirection: "row",
    gap: 8,
    backgroundColor: COLORS.blueBg,
    borderRadius: 12,
    padding: 12,
    alignItems: "flex-start",
  },
  safetyText: { flex: 1, fontSize: 12, color: COLORS.blueInk },
  approvalBox: {
    backgroundColor: "#F7FBF9",
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  approvalTitle: { fontSize: 14, fontWeight: "700", color: COLORS.ink },
  label: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  demoTag: {
    backgroundColor: COLORS.amberBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  demoTagText: { fontSize: 10, fontWeight: "700", color: COLORS.amberInk },
  providerCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 2,
  },
  providerCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
  },
  providerName: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  providerSub: { fontSize: 11, color: COLORS.inkMuted },
  providerAvail: { fontSize: 11, color: COLORS.primary, fontWeight: "600" },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.ink,
  },
  approveBtn: {
    flex: 1,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  approveBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  declineBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  declineBtnText: { color: COLORS.inkSecondary, fontSize: 13, fontWeight: "600" },
  taskCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  taskActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  completeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  completeBtnText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
  timelineRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1EDE4",
    gap: 2,
  },
  timelineSummary: { fontSize: 13, color: COLORS.ink },
  errorBox: { backgroundColor: COLORS.roseBg, borderRadius: 12, padding: 12 },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "600" },
});

