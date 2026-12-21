import OlaMap from "@/components/OlaMap";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Share,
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
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import { formatDisplayLabel } from "@dailyhelpz/shared";
import {
  getCurrentGpsCoords,
  type GpsCoords,
  openDeviceDialer,
  sendDeviceSms,
} from "@/lib/comms";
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
      preferredTimeWindow?: string | null;
    };
    plans: Array<{
      id: string;
      version: number;
      summary: string;
      steps: PlanStep[];
      contextReferences: Array<{ scope: string; label: string }>;
      clarifyingQuestions?: string[];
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
      smsSentAt: string | null;
      smsConfirmedAt: string | null;
      callInitiatedAt: string | null;
      providerStatus?: string | null;
      initialTemplate?: string | null;
      providerDistanceKm?: number | null;
      assignedToUser: { displayName: string } | null;
      selectedProvider: {
        id: string;
        name: string;
        phoneLabel: string;
        latitude: number | null;
        longitude: number | null;
        isDemoData: boolean;
      } | null;
    }>;
    activityEvents: Array<{
      id: string;
      eventType: string;
      summary: string;
      createdAt: string;
      metadata?: { adapter?: string } | null;
      actor: { displayName: string } | null;
    }>;
    comments?: Array<{
      id: string;
      body: string;
      createdAt: string;
      author: { id: string; displayName: string };
    }>;
  };
  providers: Array<{
    id: string;
    name: string;
    category?: string;
    addressLabel: string;
    availabilityLabel: string;
    phoneLabel?: string | null;
    serviceArea?: string | null;
    operatingHours?: string | null;
    hourlyRateLabel?: string | null;
    bio?: string | null;
    distanceKm?: number | null;
    latitude?: number | null;
    longitude?: number | null;
  }>;
}

export default function RequestDetailScreen() {
  const { requestId } = useLocalSearchParams<{ requestId: string }>();
  const router = useRouter();
  const { persona } = usePersona();
  const [data, setData] = useState<RequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchingProviders, setSearchingProviders] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] = useState(
    "Tomorrow, 9:30 AM - 11:00 AM"
  );
  const [needsTransport, setNeedsTransport] = useState(true);
  const [shareSummaryWithProvider, setShareSummaryWithProvider] =
    useState(false);
  const [clarificationNote, setClarificationNote] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSavedTaskId, setReviewSavedTaskId] = useState<string | null>(null);
  const [routeOrigin, setRouteOrigin] = useState<GpsCoords | null>(null);
  const [routeModalProvider, setRouteModalProvider] = useState<{
    name: string;
    latitude: number;
    longitude: number;
  } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id) {
      setData(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<RequestDetail>(
        `/api/assistance-requests/${requestId}`,
        persona.id
      );
      setData(res);
      const matchingProvider =
        res.providers.find((p) => p.category === res.request.category) ??
        res.providers[0];
      if (matchingProvider) {
        setSelectedProviderId(matchingProvider.id);
      }
      if (res.request.requesterProfile.preferredTimeWindow) {
        setPreferredTimeWindow(
          `Tomorrow, ${res.request.requesterProfile.preferredTimeWindow}`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load request");
    } finally {
      setLoading(false);
    }
  }, [requestId, persona.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const hasPendingAcceptance = data?.request.tasks.some(
      (t) => t.providerStatus === "PENDING_ACCEPTANCE" && t.status !== "COMPLETED"
    );
    if (!hasPendingAcceptance || !persona.id) return;
    const timer = setInterval(() => {
      void load();
    }, 5000);
    return () => clearInterval(timer);
  }, [data, persona.id, load]);

  const handleSearchNearbyProviders = async () => {
    if (!persona.id) return;
    safeHaptic();
    setSearchingProviders(true);
    setError(null);
    try {
      const gps = await getCurrentGpsCoords();
      const res = await apiFetch<RequestDetail>(
        `/api/assistance-requests/${requestId}?lat=${gps.lat}&lng=${gps.lng}`,
        persona.id
      );
      setData(res);
      const best =
        res.providers.find((p) => p.category === res.request.category) ??
        res.providers[0];
      if (best) setSelectedProviderId(best.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not search nearby providers"
      );
    } finally {
      setSearchingProviders(false);
    }
  };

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

        {/* Lifecycle Progress Stepper */}
        {(() => {
          const stages = ["Submitted", "Plan Ready", "Approved", "Completed"];
          const activeIdx =
            request.status === "COMPLETED"
              ? 3
              : request.status === "IN_PROGRESS" || request.status === "APPROVED"
              ? 2
              : request.plans.length > 0
              ? 1
              : 0;
          const isNegative =
            request.status === "REJECTED" || request.status === "CANCELLED";

          return (
            <View style={{ flexDirection: "row", gap: 6, paddingTop: 2 }}>
              {stages.map((label, idx) => {
                const done = !isNegative && idx <= activeIdx;
                return (
                  <View key={label} style={{ flex: 1, gap: 4 }}>
                    <View
                      style={{
                        height: 5,
                        borderRadius: 999,
                        backgroundColor:
                          isNegative && idx === activeIdx
                            ? COLORS.roseDot
                            : done
                            ? COLORS.surfaceDark
                            : COLORS.border,
                      }}
                    />
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: done ? "700" : "500",
                        color: done ? COLORS.primary : COLORS.inkMuted,
                      }}
                    >
                      {label}
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        })()}
        <View style={styles.quoteBox}>
          <Text style={styles.quoteLabel}>Original request</Text>
          <Text style={styles.quoteText}>“{request.originalMessage}”</Text>
        </View>
        <Text style={styles.meta}>
          Category: {formatDisplayLabel(request.category)} · Priority:{" "}
          {formatDisplayLabel(request.urgencyLabel)}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
          <TouchableOpacity
            onPress={() => {
              const task = request.tasks[0];
              const msg = [
                `DailyHelpz Update for ${request.requesterProfile.displayName}:`,
                `Status: ${request.status.replace(/_/g, " ")}`,
                `Summary: ${request.normalizedSummary ?? request.originalMessage}`,
                ...(task
                  ? [
                      `Helper: ${
                        task.assignedToUser?.displayName ?? "Coordinator"
                      }`,
                    ]
                  : []),
              ].join("\n");
              void Share.share({ message: msg });
            }}
            style={styles.secondaryBtn}
          >
            <Text style={styles.secondaryBtnText}>Share update</Text>
          </TouchableOpacity>
          {!["COMPLETED", "CANCELLED"].includes(request.status) && (
            <>
              {!plan?.approval && (
                <TouchableOpacity
                  disabled={busy}
                  onPress={() =>
                    runAction(() =>
                      apiFetch(
                        `/api/assistance-requests/${request.id}/understand`,
                        persona.id,
                        { method: "POST", body: "{}" }
                      )
                    )
                  }
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryBtnText}>Re-run plan</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                disabled={busy}
                onPress={() =>
                  runAction(() =>
                    apiFetch(
                      `/api/assistance-requests/${request.id}/cancel`,
                      persona.id,
                      {
                        method: "POST",
                        body: JSON.stringify({ reason: "Cancelled on mobile" }),
                      }
                    )
                  )
                }
                style={styles.secondaryBtn}
              >
                <Text style={[styles.secondaryBtnText, { color: "#991B1B" }]}>
                  Cancel request
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>

      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {(request.urgencyLabel === "URGENT_REVIEW" ||
        request.category === "URGENT_CONCERN") && (
        <View
          style={{
            backgroundColor: COLORS.amberBg,
            borderRadius: 16,
            padding: 14,
            gap: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <AlertTriangle size={16} color={COLORS.amberInk} />
            <Text style={{ fontSize: 13, fontWeight: "600", color: COLORS.amberInk }}>
              Urgent Safety Guidance
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: COLORS.amberInk, lineHeight: 17 }}>
            For immediate danger, contact local emergency services (911 / 112)
            directly. DailyHelpz cannot place real emergency calls.
          </Text>
          <TouchableOpacity
            onPress={() => router.push("/emergency-demo")}
            style={{
              alignSelf: "flex-start",
              backgroundColor: COLORS.amberInk,
              borderRadius: 10,
              paddingHorizontal: 12,
              paddingVertical: 7,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: COLORS.inkOnDark }}>
              Open urgent demo
            </Text>
          </TouchableOpacity>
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
          {(() => {
            const planEvent = request.activityEvents.find(
              (ev) => ev.eventType === "PLAN_GENERATED" && ev.metadata?.adapter
            );
            const adapterName = planEvent?.metadata?.adapter;
            if (!adapterName) return null;
            const isBedrock = adapterName.startsWith("bedrock:");
            return (
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>
                  {isBedrock
                    ? "Planned by Amazon Bedrock · Nova Lite"
                    : `Planner: ${adapterName}`}
                </Text>
              </View>
            );
          })()}

          <View style={styles.contextBox}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={14} color={COLORS.primary} />
              <Text style={styles.contextTitle}>Consented context used</Text>
            </View>
            {plan.contextReferences.map((ctx, i) => (
              <Text key={i} style={styles.contextItem}>
                • {formatDisplayLabel(ctx.scope)}:{" "}
                {ctx.label.includes("_") && !ctx.label.includes(" ")
                  ? formatDisplayLabel(ctx.label)
                  : ctx.label}
              </Text>
            ))}
          </View>

          {plan.clarifyingQuestions && plan.clarifyingQuestions.length > 0 && (
            <View
              style={{
                backgroundColor: COLORS.amberBg,
                borderRadius: 12,
                padding: 12,
                gap: 6,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "600", color: COLORS.amberInk }}>
                Clarifying questions
              </Text>
              {plan.clarifyingQuestions.map((q, idx) => (
                <Text key={idx} style={{ fontSize: 12, color: COLORS.amberInk }}>
                  • {q}
                </Text>
              ))}
              {!plan.approval && (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <TextInput
                    value={clarificationNote}
                    onChangeText={setClarificationNote}
                    placeholder="Add clarification..."
                    style={styles.input}
                  />
                  <TouchableOpacity
                    disabled={busy || clarificationNote.trim().length < 2}
                    onPress={() =>
                      runAction(async () => {
                        await apiFetch(
                          `/api/assistance-requests/${request.id}/understand`,
                          persona.id,
                          {
                            method: "POST",
                            body: JSON.stringify({
                              clarificationNote: clarificationNote.trim(),
                            }),
                          }
                        );
                        setClarificationNote("");
                      })
                    }
                    style={[
                      styles.secondaryBtn,
                      { alignSelf: "flex-start", backgroundColor: COLORS.amberInk },
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "600", color: COLORS.inkOnDark }}>
                      Answer &amp; Re-run Plan
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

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
                    <Text style={styles.label}>
                      Nearby Best-Match Providers
                    </Text>
                    <TouchableOpacity
                      disabled={searchingProviders}
                      onPress={handleSearchNearbyProviders}
                      style={styles.searchPillBtn}
                    >
                      <Text style={styles.searchPillText}>
                        {searchingProviders ? "Searching..." : "Find Closest"}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {searchingProviders && (
                    <View style={styles.searchingBanner}>
                      <ActivityIndicator size="small" color={COLORS.primary} />
                      <Text style={styles.searchingText}>
                        Searching &amp; ranking closest verified providers near you...
                      </Text>
                    </View>
                  )}

                  {providers.map((p, idx) => {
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
                        <View style={styles.rowBetween}>
                          <Text style={styles.providerName}>{p.name}</Text>
                          <View style={styles.matchBadge}>
                            <Text style={styles.matchBadgeText}>
                              {p.distanceKm != null
                                ? `${p.distanceKm} km`
                                : idx === 0
                                ? "Best Match"
                                : "Nearby"}
                            </Text>
                          </View>
                        </View>
                        <Text style={styles.providerSub}>{p.addressLabel}</Text>
                        {p.phoneLabel ? (
                          <Text style={styles.providerTrustMeta}>
                            Contact: {p.phoneLabel}
                            {p.operatingHours ? ` · ${p.operatingHours}` : ""}
                          </Text>
                        ) : null}
                        {p.hourlyRateLabel || p.serviceArea ? (
                          <Text style={styles.providerTrustMeta}>
                            {[p.hourlyRateLabel, p.serviceArea]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        ) : null}
                        {p.bio ? (
                          <Text style={styles.providerAvail} numberOfLines={2}>
                            {p.bio}
                          </Text>
                        ) : (
                          <Text style={styles.providerAvail}>
                            {p.availabilityLabel}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}

                  {(() => {
                    const selected = providers.find(
                      (p) => p.id === selectedProviderId
                    );
                    if (!selected || selected.latitude == null || selected.longitude == null) {
                      return null;
                    }
                    return <OlaMap places={[selected]} />;
                  })()}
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
                  trackColor={{ false: COLORS.borderStrong, true: COLORS.surfaceDark }}
                  thumbColor={COLORS.surface}
                />
              </View>

              {showProviders && (
                <View style={styles.rowBetween}>
                  <Text style={[styles.label, { flex: 1 }]}>
                    Share summary with demo provider
                  </Text>
                  <Switch
                    value={shareSummaryWithProvider}
                    onValueChange={setShareSummaryWithProvider}
                    trackColor={{ false: COLORS.borderStrong, true: COLORS.surfaceDark }}
                    thumbColor={COLORS.surface}
                  />
                </View>
              )}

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
                          fontWeight: "600",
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
                    runAction(async () => {
                      const gps = await getCurrentGpsCoords().catch(() => null);
                      return apiFetch(`/api/plans/${plan.id}/approve`, persona.id, {
                        method: "POST",
                        body: JSON.stringify({
                          selectedProviderId:
                            showProviders && selectedProviderId
                              ? selectedProviderId
                              : undefined,
                          autoMatchNearest: !(showProviders && selectedProviderId),
                          latitude: gps?.lat,
                          longitude: gps?.lng,
                          preferredTimeWindow,
                          needsTransport,
                          shareSummaryWithProvider,
                        }),
                      });
                    })
                  }
                  style={styles.approveBtn}
                >
                  <CheckCircle2 size={16} color={COLORS.inkOnDark} />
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
                <View style={{ gap: 3 }}>
                  <Text style={styles.meta}>
                    Provider: {t.selectedProvider.name} ·{" "}
                    {t.selectedProvider.phoneLabel}
                    {t.providerDistanceKm != null
                      ? ` (${t.providerDistanceKm} km)`
                      : ""}
                  </Text>
                  {t.providerStatus ? (
                    <Text style={styles.providerStatusMeta}>
                      Provider response:{" "}
                      {t.providerStatus === "ACCEPTED"
                        ? "Accepted & Connected ✓"
                        : t.providerStatus === "DECLINED"
                        ? "Declined (Auto-fallback triggered)"
                        : "Awaiting Provider Acceptance"}
                    </Text>
                  ) : null}
                </View>
              )}

              {/* Multi-Channel Template Dispatch + SMS -> Confirm -> Call + Route Tracking */}
              {t.selectedProvider && t.status !== "COMPLETED" && (
                <View style={styles.commsBox}>
                  <Text style={styles.label}>
                    Send Initial Template (In-App · SMS · WhatsApp)
                  </Text>
                  {t.initialTemplate ? (
                    <Text style={styles.templatePreview} numberOfLines={4}>
                      {t.initialTemplate}
                    </Text>
                  ) : null}
                  <View style={styles.taskActions}>
                    <TouchableOpacity
                      disabled={busy}
                      onPress={() =>
                        runAction(async () => {
                          const templateMsg =
                            t.initialTemplate ??
                            `DailyHelpz Request (${request.requesterProfile.displayName}): ${request.normalizedSummary ?? request.originalMessage}. Window: ${t.preferredTimeWindow ?? "Flexible"}.`;
                          await sendDeviceSms(
                            t.selectedProvider!.phoneLabel,
                            templateMsg
                          );
                          await apiFetch(
                            `/api/coordination-tasks/${t.id}/dispatch`,
                            persona.id,
                            {
                              method: "POST",
                              body: JSON.stringify({ channel: "SMS" }),
                            }
                          );
                        })
                      }
                      style={styles.secondaryBtn}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <MessageSquare size={12} color={COLORS.ink} />
                        <Text style={styles.secondaryBtnText}>
                          {t.smsSentAt ? "Resend SMS" : "Send SMS"}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity
                      disabled={busy}
                      onPress={() =>
                        runAction(async () => {
                          const templateMsg =
                            t.initialTemplate ??
                            `DailyHelpz Request (${request.requesterProfile.displayName}): ${request.normalizedSummary ?? request.originalMessage}. Window: ${t.preferredTimeWindow ?? "Flexible"}.`;
                          const digits = t.selectedProvider!.phoneLabel.replace(
                            /[^\d]/g,
                            ""
                          );
                          if (digits) {
                            await Linking.openURL(
                              `https://wa.me/${digits}?text=${encodeURIComponent(
                                templateMsg
                              )}`
                            );
                          }
                          await apiFetch(
                            `/api/coordination-tasks/${t.id}/dispatch`,
                            persona.id,
                            {
                              method: "POST",
                              body: JSON.stringify({ channel: "WHATSAPP" }),
                            }
                          );
                        })
                      }
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      disabled={busy}
                      onPress={() =>
                        runAction(() =>
                          apiFetch(
                            `/api/coordination-tasks/${t.id}/dispatch`,
                            persona.id,
                            {
                              method: "POST",
                              body: JSON.stringify({ channel: "IN_APP" }),
                            }
                          )
                        )
                      }
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>In-App Ping</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      disabled={busy || Boolean(t.smsConfirmedAt)}
                      onPress={() =>
                        runAction(() =>
                          apiFetch(
                            `/api/coordination-tasks/${t.id}/confirm-sms`,
                            persona.id,
                            { method: "POST", body: "{}" }
                          )
                        )
                      }
                      style={[
                        styles.secondaryBtn,
                        t.smsConfirmedAt && { backgroundColor: COLORS.emeraldBg },
                      ]}
                    >
                      <Text style={styles.secondaryBtnText}>
                        {t.smsConfirmedAt ? "Confirmed ✓" : "Mark Confirmed"}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      disabled={busy || !t.smsConfirmedAt}
                      onPress={() =>
                        runAction(async () => {
                          await apiFetch(
                            `/api/coordination-tasks/${t.id}/call`,
                            persona.id,
                            { method: "POST", body: "{}" }
                          );
                          await openDeviceDialer(t.selectedProvider!.phoneLabel);
                        })
                      }
                      style={[
                        styles.completeBtn,
                        !t.smsConfirmedAt && { opacity: 0.45 },
                      ]}
                    >
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <Phone size={12} color="#FFFFFF" />
                        <Text style={styles.completeBtnText}>
                          {t.smsConfirmedAt ? "3. Call Provider" : "3. Call (Locked)"}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {t.selectedProvider.latitude != null &&
                      t.selectedProvider.longitude != null && (
                        <TouchableOpacity
                          onPress={async () => {
                            safeHaptic();
                            try {
                              const origin = await getCurrentGpsCoords();
                              setRouteOrigin(origin);
                              setRouteModalProvider({
                                name: t.selectedProvider!.name,
                                latitude: t.selectedProvider!.latitude!,
                                longitude: t.selectedProvider!.longitude!,
                              });
                            } catch (err) {
                              setError(err instanceof Error ? err.message : "Location unavailable.");
                            }
                          }}
                          style={styles.secondaryBtn}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <Navigation size={12} color={COLORS.primary} />
                            <Text style={[styles.secondaryBtnText, { color: COLORS.primary }]}>
                              Track Route
                            </Text>
                          </View>
                        </TouchableOpacity>
                      )}
                  </View>
                </View>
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

              {t.selectedProvider &&
                (t.status === "IN_PROGRESS" || t.status === "COMPLETED") && (
                  <View style={styles.templatePreview}>
                    <Text style={styles.label}>
                      Rate {t.selectedProvider.name}
                    </Text>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <TouchableOpacity
                          key={star}
                          onPress={() => {
                            safeHaptic();
                            setReviewRating(star);
                          }}
                        >
                          <Star
                            size={20}
                            color={
                              star <= reviewRating ? "#D97706" : COLORS.borderStrong
                            }
                            fill={
                              star <= reviewRating ? "#D97706" : "transparent"
                            }
                          />
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      value={reviewComment}
                      onChangeText={setReviewComment}
                      placeholder="Optional feedback for the provider..."
                      placeholderTextColor={COLORS.inkMuted}
                      style={styles.input}
                    />
                    <TouchableOpacity
                      disabled={busy}
                      onPress={() =>
                        runAction(async () => {
                          await apiFetch(
                            `/api/coordination-tasks/${t.id}/review`,
                            persona.id,
                            {
                              method: "POST",
                              body: JSON.stringify({
                                rating: reviewRating,
                                comment: reviewComment.trim() || undefined,
                              }),
                            }
                          );
                          setReviewSavedTaskId(t.id);
                          setReviewComment("");
                        })
                      }
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.secondaryBtnText}>
                        {reviewSavedTaskId === t.id
                          ? "Review Saved ✓"
                          : "Submit Rating & Review"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
            </View>
          ))}
        </View>
      )}

      {/* Care Circle Notes */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Care Circle Notes</Text>
        {(request.comments ?? []).length === 0 ? (
          <Text style={styles.meta}>No care-circle notes yet.</Text>
        ) : (
          (request.comments ?? []).map((c) => (
            <View key={c.id} style={styles.quoteBox}>
              <Text style={styles.quoteLabel}>
                {c.author.displayName} ·{" "}
                {new Date(c.createdAt).toLocaleTimeString()}
              </Text>
              <Text style={styles.quoteText}>{c.body}</Text>
            </View>
          ))
        )}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput
            value={commentBody}
            onChangeText={setCommentBody}
            placeholder="Post a care-circle note..."
            style={[styles.input, { flex: 1 }]}
          />
          <TouchableOpacity
            disabled={busy || !commentBody.trim()}
            onPress={() =>
              runAction(async () => {
                await apiFetch(
                  `/api/assistance-requests/${request.id}/comments`,
                  persona.id,
                  {
                    method: "POST",
                    body: JSON.stringify({ body: commentBody.trim() }),
                  }
                );
                setCommentBody("");
              })
            }
            style={[styles.completeBtn, { paddingHorizontal: 14 }]}
          >
            <Text style={styles.completeBtnText}>Post</Text>
          </TouchableOpacity>
        </View>
      </View>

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

      {routeModalProvider && (
        <OlaMap
          modalOnly
          expanded
          title={`Route to ${routeModalProvider.name}`}
          places={[routeModalProvider]}
          location={routeOrigin}
          routeTo={{
            lat: routeModalProvider.latitude,
            lng: routeModalProvider.longitude,
            name: routeModalProvider.name,
          }}
          onExpandedChange={(open) => {
            if (!open) setRouteModalProvider(null);
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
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
  title: { fontSize: 18, fontWeight: "600", color: COLORS.ink, lineHeight: 24, letterSpacing: -0.2 },
  sectionTitle: { fontSize: 16, fontWeight: "600", color: COLORS.ink },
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
  contextTitle: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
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
  stepTitle: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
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
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.surfaceDark,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  approvalTitle: { fontSize: 14, fontWeight: "600", color: COLORS.ink },
  label: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  demoTag: {
    backgroundColor: COLORS.amberBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  demoTagText: { fontSize: 10, fontWeight: "600", color: COLORS.amberInk },
  providerCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 2,
  },
  providerCardActive: {
    borderColor: COLORS.surfaceDark,
    backgroundColor: COLORS.surfaceTint,
  },
  providerName: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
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
    backgroundColor: COLORS.surfaceDark,
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  approveBtnText: { color: COLORS.inkOnDark, fontSize: 13, fontWeight: "600" },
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
  commsBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 10,
    gap: 4,
    marginTop: 4,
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
    backgroundColor: COLORS.surfaceDark,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  completeBtnText: { fontSize: 12, fontWeight: "600", color: COLORS.inkOnDark },
  timelineRow: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    gap: 3,
  },
  timelineSummary: { fontSize: 13, color: COLORS.ink },
  errorBox: { backgroundColor: COLORS.roseBg, borderRadius: 12, padding: 12 },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "600" },
  searchPillBtn: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  searchPillText: { fontSize: 11, fontWeight: "600", color: COLORS.inkOnDark },
  searchingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  searchingText: { fontSize: 12, color: COLORS.inkSecondary, flex: 1 },
  matchBadge: {
    backgroundColor: COLORS.emeraldBg,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  matchBadgeText: { fontSize: 10, fontWeight: "700", color: COLORS.emeraldInk },
  providerTrustMeta: { fontSize: 11, color: COLORS.inkSecondary, marginTop: 2 },
  providerStatusMeta: { fontSize: 11, fontWeight: "700", color: COLORS.primary },
  templatePreview: {
    fontSize: 11,
    color: COLORS.inkSecondary,
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  aiBadge: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.blueBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  aiBadgeText: { fontSize: 11, fontWeight: "600", color: COLORS.blueInk },
});

