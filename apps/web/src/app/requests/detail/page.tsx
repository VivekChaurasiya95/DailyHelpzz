"use client";

import OlaMap from "@/components/OlaMap";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Printer,
  Share2,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import DetailRoute from "@/components/DetailRoute";

interface PlanStep {
  type: string;
  title: string;
  description: string;
  requiresApproval: boolean;
  requiredConsentScope?: string;
}

interface RequestDetailResponse {
  request: {
    id: string;
    familyId: string;
    category: string;
    originalMessage: string;
    normalizedSummary: string | null;
    urgencyLabel: string;
    status: string;
    createdAt: string;
    requesterProfile: {
      id: string;
      displayName: string;
      relationshipLabel: string;
      preferredContactMethod: string;
      preferredTimeWindow?: string | null;
    };
    plans: Array<{
      id: string;
      version: number;
      summary: string;
      steps: PlanStep[];
      contextReferences: Array<{ scope: string; label: string }>;
      clarifyingQuestions: string[];
      safetyNote: string;
      requiresApproval: boolean;
      approval: {
        id: string;
        decision: string;
        approvedActionSummary: string;
        createdAt: string;
        approver: { displayName: string };
      } | null;
    }>;
    tasks: Array<{
      id: string;
      type: string;
      status: string;
      preferredTimeWindow: string | null;
      needsTransport: boolean;
      externalReference: string | null;
      providerStatus?: string | null;
      initialTemplate?: string | null;
      providerDistanceKm?: number | null;
      smsSentAt?: string | null;
      smsConfirmedAt?: string | null;
      assignedToUser: { displayName: string } | null;
      selectedProvider: {
        id: string;
        name: string;
        phoneLabel?: string | null;
        addressLabel: string;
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
    category: string;
    addressLabel: string;
    availabilityLabel: string;
    phoneLabel?: string | null;
    serviceArea?: string | null;
    operatingHours?: string | null;
    hourlyRateLabel?: string | null;
    bio?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    distanceKm?: number | null;
    isDistant?: boolean;
    isDemoData: boolean;
  }>;
}

export default function RequestDetailPage() {
  return (
    <DetailRoute section="requests" detailPage="detail">
      {(requestId) => <RequestDetail requestId={requestId} />}
    </DetailRoute>
  );
}

function RequestDetail({ requestId }: { requestId: string }) {
  const params = { requestId };
  const retryPlanning = useSearchParams().get("planning") === "retry";
  const { persona } = usePersona();
  const [data, setData] = useState<RequestDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchingProviders, setSearchingProviders] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [selectedProviderId, setSelectedProviderId] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] = useState(
    "Tomorrow, 9:30 AM - 11:00 AM"
  );
  const [needsTransport, setNeedsTransport] = useState(true);
  const [shareSummaryWithProvider, setShareSummaryWithProvider] =
    useState(false);
  const [copiedUpdate, setCopiedUpdate] = useState(false);
  const [clarificationNote, setClarificationNote] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSavedTaskId, setReviewSavedTaskId] = useState<string | null>(null);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RequestDetailResponse>(
        `/api/assistance-requests/${params.requestId}`,
        persona.id
      );
      setData(res);
      const matchingProvider =
        res.providers.find((p) => p.category === res.request.category) ??
        res.providers[0];
      if (matchingProvider) {
        setSelectedProviderId(matchingProvider.id);
        if (matchingProvider.isDistant) {
          setNeedsTransport(true);
        }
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
  };

  useEffect(() => {
    void loadDetail();
  }, [params.requestId, persona.id]);

  useEffect(() => {
    const hasPendingAcceptance = data?.request.tasks.some(
      (t) => t.providerStatus === "PENDING_ACCEPTANCE" && t.status !== "COMPLETED"
    );
    if (!hasPendingAcceptance || !persona.id) return;
    const timer = setInterval(() => {
      void apiFetch<RequestDetailResponse>(
        `/api/assistance-requests/${params.requestId}`,
        persona.id
      )
        .then((res) => setData(res))
        .catch(() => { });
    }, 5000);
    return () => clearInterval(timer);
  }, [data, params.requestId, persona.id]);

  const handleSearchNearbyProviders = async () => {
    setSearchingProviders(true);
    setError(null);
    try {
      let query = "";
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        const coords = await new Promise<{ lat: number; lng: number } | null>(
          (resolve) => {
            navigator.geolocation.getCurrentPosition(
              (pos) =>
                resolve({
                  lat: pos.coords.latitude,
                  lng: pos.coords.longitude,
                }),
              () => resolve(null),
              { timeout: 4000 }
            );
          }
        );
        if (coords) {
          query = `?lat=${coords.lat}&lng=${coords.lng}`;
        }
      }
      const res = await apiFetch<RequestDetailResponse>(
        `/api/assistance-requests/${params.requestId}${query}`,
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

  const handleDispatchChannel = async (
    taskId: string,
    channel: "IN_APP" | "SMS" | "WHATSAPP",
    phoneLabel?: string | null,
    templateMsg?: string | null
  ) => {
    setActionBusy(true);
    setError(null);
    try {
      if (channel === "WHATSAPP" && phoneLabel) {
        const digits = phoneLabel.replace(/[^\d]/g, "");
        if (digits) {
          window.open(
            `https://wa.me/${digits}?text=${encodeURIComponent(
              templateMsg ?? "DailyHelpz Assistance Request"
            )}`,
            "_blank",
            "noopener,noreferrer"
          );
        }
      } else if (channel === "SMS" && phoneLabel) {
        window.location.href = `sms:${phoneLabel}?body=${encodeURIComponent(
          templateMsg ?? "DailyHelpz Assistance Request"
        )}`;
      }
      await apiFetch(`/api/coordination-tasks/${taskId}/dispatch`, persona.id, {
        method: "POST",
        body: JSON.stringify({ channel }),
      });
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dispatch failed");
    } finally {
      setActionBusy(false);
    }
  };

  const handleApprove = async (planId: string) => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/plans/${planId}/approve`, persona.id, {
        method: "POST",
        body: JSON.stringify({
          selectedProviderId,
          preferredTimeWindow,
          needsTransport,
          shareSummaryWithProvider,
        }),
      });
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async (planId: string) => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/plans/${planId}/reject`, persona.id, {
        method: "POST",
        body: JSON.stringify({ reason: "Declined during family review" }),
      });
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rejection failed");
    } finally {
      setActionBusy(false);
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/coordination-tasks/${taskId}/complete`, persona.id, {
        method: "POST",
        body: "{}",
      });
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to complete task");
    } finally {
      setActionBusy(false);
    }
  };

  const handleClaimTask = async (taskId: string) => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/coordination-tasks/${taskId}/claim`, persona.id, {
        method: "POST",
        body: "{}",
      });
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to claim task");
    } finally {
      setActionBusy(false);
    }
  };

  const handleReassignTask = async (taskId: string, assigneeUserId: string) => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(
        `/api/coordination-tasks/${taskId}/reassign`,
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            assigneeUserId,
            reason: "Backup contact coordination",
          }),
        }
      );
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reassign task");
    } finally {
      setActionBusy(false);
    }
  };

  const handleRegeneratePlan = async (note?: string) => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(
        `/api/assistance-requests/${params.requestId}/understand`,
        persona.id,
        {
          method: "POST",
          body: JSON.stringify(
            note && note.trim().length >= 2
              ? { clarificationNote: note.trim() }
              : {}
          ),
        }
      );
      setClarificationNote("");
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to regenerate plan");
    } finally {
      setActionBusy(false);
    }
  };

  const handleCancelRequest = async () => {
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(
        `/api/assistance-requests/${params.requestId}/cancel`,
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({ reason: "Cancelled by family member" }),
        }
      );
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel request");
    } finally {
      setActionBusy(false);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setActionBusy(true);
    setError(null);
    try {
      await apiFetch(
        `/api/assistance-requests/${params.requestId}/comments`,
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({ body: commentBody.trim() }),
        }
      );
      setCommentBody("");
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post note");
    } finally {
      setActionBusy(false);
    }
  };

  const handleCopyFamilyUpdate = async () => {
    if (!data) return;
    const { request } = data;
    const task = request.tasks[0];
    const lines = [
      `DailyHelpz Update for ${request.requesterProfile.displayName}:`,
      `Status: ${request.status.replace(/_/g, " ")}`,
      `Summary: ${request.normalizedSummary ?? request.originalMessage}`,
      ...(task
        ? [
          `Helper: ${task.assignedToUser?.displayName ?? "Coordinator"}`,
          ...(task.selectedProvider
            ? [`Provider: ${task.selectedProvider.name} (Demo)`]
            : []),
          ...(task.preferredTimeWindow
            ? [`Window: ${task.preferredTimeWindow}`]
            : []),
        ]
        : []),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedUpdate(true);
      setTimeout(() => setCopiedUpdate(false), 2500);
    } catch {
      setError("Could not copy update to clipboard.");
    }
  };

  if (loading) {
    return (
      <div className="h-48 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl bg-white border border-rose-200 p-6 space-y-2">
        <p className="font-medium text-rose-900">{error}</p>
        <button
          onClick={loadDetail}
          className="rounded-lg bg-[#1b6b52] px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const { request, providers } = data;
  const latestPlan = request.plans[0];
  const hasProviderStep = latestPlan?.steps.some(
    (s) => s.type === "SHOW_PROVIDER_OPTIONS"
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#55625d]">
            Requester: {request.requesterProfile.displayName} (
            {request.requesterProfile.relationshipLabel})
          </span>
          <span className="rounded-full bg-[#eaf4f0] text-[#1b6b52] px-3 py-1 text-xs font-semibold">
            {request.status.replace(/_/g, " ")}
          </span>
        </div>

        <h1 className="text-xl font-semibold">
          {request.normalizedSummary ?? request.originalMessage}
        </h1>

        {/* Lifecycle Progress Stepper */}
        {(() => {
          const stages = [
            { key: "SUBMITTED", label: "Submitted" },
            { key: "PLAN_READY", label: "Plan ready" },
            { key: "APPROVED", label: "Approved" },
            { key: "COMPLETED", label: "Completed" },
          ];
          const activeIdx =
            request.status === "COMPLETED"
              ? 3
              : request.status === "IN_PROGRESS" || request.status === "APPROVED"
                ? 2
                : request.plans.length > 0
                  ? 1
                  : 0;
          const isTerminalNegative =
            request.status === "REJECTED" || request.status === "CANCELLED";

          return (
            <div className="grid grid-cols-4 gap-2 pt-1">
              {stages.map((stage, idx) => {
                const done = !isTerminalNegative && idx <= activeIdx;
                return (
                  <div key={stage.key} className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full transition-colors ${isTerminalNegative && idx === activeIdx
                        ? "bg-rose-400"
                        : done
                          ? "bg-[#1b6b52]"
                          : "bg-[#e8e3d9]"
                        }`}
                    />
                    <span
                      className={`block text-[11px] font-medium ${done ? "text-[#1b6b52]" : "text-[#55625d]"
                        }`}
                    >
                      {stage.label}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })()}

        <div className="rounded-xl bg-[#f7f5f0] p-3.5 text-sm">
          <span className="text-xs font-medium text-[#55625d] block mb-1">
            Original request
          </span>
          “{request.originalMessage}”
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-3 text-xs text-[#55625d]">
            <span>
              Category:{" "}
              <strong className="text-[#1c2421]">
                {request.category
                  .replace(/_/g, " ")
                  .toLowerCase()
                  .replace(/\b\w/g, (c) => c.toUpperCase())}
              </strong>
            </span>
            <span>·</span>
            <span>
              Priority:{" "}
              <strong className="text-[#1c2421]">
                {request.urgencyLabel
                  .replace(/_/g, " ")
                  .toLowerCase()
                  .replace(/\b\w/g, (c) => c.toUpperCase())}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={handleCopyFamilyUpdate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52]"
            >
              <Share2 className="w-3.5 h-3.5" />
              {copiedUpdate ? "Copied update!" : "Copy family update"}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52]"
            >
              <Printer className="w-3.5 h-3.5" />
              Print summary
            </button>
            {!["COMPLETED", "CANCELLED"].includes(request.status) && (
              <>
                {!latestPlan?.approval && (
                  <button
                    type="button"
                    onClick={() => handleRegeneratePlan()}
                    disabled={actionBusy}
                    className="rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52] disabled:opacity-60"
                  >
                    Re-run plan
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCancelRequest}
                  disabled={actionBusy}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-100 disabled:opacity-60"
                >
                  Cancel request
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
          {error}
        </div>
      )}
      {retryPlanning && !latestPlan && !error && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
          This request was saved. Use Re-run plan to try preparing the plan again.
        </p>
      )}

      {(request.urgencyLabel === "URGENT_REVIEW" ||
        request.category === "URGENT_CONCERN") && (
          <section className="rounded-2xl bg-amber-50 border border-amber-300 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-900 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-amber-950">
                  Urgent Safety Guidance
                </p>
                <p className="text-xs text-amber-900">
                  If anyone is in immediate danger, contact local emergency
                  services (911 / 112) directly. DailyHelpz cannot place real
                  emergency calls.
                </p>
              </div>
            </div>
            <Link
              href="/emergency-demo"
              className="shrink-0 rounded-xl bg-amber-900 px-4 py-2 text-xs font-medium text-white hover:bg-amber-950"
            >
              Open Urgent Demo (404Error)
            </Link>
          </section>
        )}

      {/* S04 Understanding & Plan */}
      {latestPlan && (
        <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold">
                Proposed Assistance Plan (v{latestPlan.version})
              </h2>
              {(() => {
                const planEvent = request.activityEvents.find(
                  (ev) => ev.eventType === "PLAN_GENERATED" && ev.metadata?.adapter
                );
                const adapterName = planEvent?.metadata?.adapter;
                if (!adapterName) return null;
                const isBedrock = adapterName.startsWith("bedrock:");
                return (
                  <span className="rounded-full bg-[#EEF2F7] text-[#354B6E] px-2.5 py-0.5 text-[11px] font-semibold">
                    {isBedrock
                      ? "Planned by Amazon Bedrock · Nova Lite"
                      : `Planner: ${adapterName}`}
                  </span>
                );
              })()}
            </div>
            <span className="text-xs text-[#55625d]">
              {latestPlan.approval
                ? `Decision: ${latestPlan.approval.decision}`
                : "Suggested — awaiting approval"}
            </span>
          </div>

          {/* Context Used */}
          <div className="rounded-xl border border-[#e4dfd5] bg-[#fcfbf8] p-4 space-y-2">
            <div className="text-xs font-semibold text-[#1b6b52] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Consented context used
            </div>
            <ul className="text-xs text-[#55625d] list-disc list-inside space-y-1">
              {latestPlan.contextReferences.map((ctx, idx) => (
                <li key={idx}>
                  <span className="font-medium">
                    {ctx.scope
                      .replace(/_/g, " ")
                      .toLowerCase()
                      .replace(/\b\w/g, (c) => c.toUpperCase())}
                  </span>
                  :{" "}
                  {ctx.label.includes("_") && !ctx.label.includes(" ")
                    ? ctx.label
                      .replace(/[._-]+/g, " ")
                      .toLowerCase()
                      .replace(/\b\w/g, (c) => c.toUpperCase())
                    : ctx.label}
                </li>
              ))}
            </ul>
          </div>

          {/* Clarifying Questions */}
          {latestPlan.clarifyingQuestions?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-amber-950">
                Clarifying questions
              </div>
              <ul className="text-xs text-amber-900 list-disc list-inside space-y-1">
                {latestPlan.clarifyingQuestions.map((q, idx) => (
                  <li key={idx}>{q}</li>
                ))}
              </ul>
              {!latestPlan.approval && (
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    type="text"
                    value={clarificationNote}
                    onChange={(e) => setClarificationNote(e.target.value)}
                    placeholder="Add clarification (e.g. Afternoon 3-5 PM, need cab)..."
                    className="flex-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-[#1c2421]"
                  />
                  <button
                    type="button"
                    disabled={actionBusy || clarificationNote.trim().length < 2}
                    onClick={() => handleRegeneratePlan(clarificationNote)}
                    className="shrink-0 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-950 disabled:opacity-50"
                  >
                    Answer &amp; re-run plan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Steps */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-medium">Proposed steps</h3>
            {latestPlan.steps.map((step, i) => (
              <div
                key={i}
                className="rounded-xl border border-[#e4dfd5] p-3.5 flex items-start justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium">{step.title}</p>
                  <p className="text-xs text-[#55625d] mt-0.5">
                    {step.description}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${step.requiresApproval
                    ? "bg-amber-100 text-amber-900"
                    : "bg-slate-100 text-slate-700"
                    }`}
                >
                  {step.requiresApproval ? "Requires approval" : "Informational"}
                </span>
              </div>
            ))}
          </div>

          {/* Safety Note */}
          <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 flex items-start gap-2.5 text-xs text-blue-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{latestPlan.safetyNote}</span>
          </div>

          {/* S05 Approval Review (only if not yet decided) */}
          {!latestPlan.approval && (
            <div className="rounded-2xl border border-[#D6D4CE] bg-[#F5F4F0] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#1A1917]">
                Approval Review — Confirm before coordinating
              </h3>

              {hasProviderStep && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#1A1917]">
                      Nearby Best-Match Providers
                    </label>
                    <button
                      type="button"
                      disabled={searchingProviders}
                      onClick={handleSearchNearbyProviders}
                      className="rounded-full bg-[#1C1B19] px-3 py-1 text-[11px] font-medium text-[#FAF9F6] hover:bg-[#121110] disabled:opacity-60"
                    >
                      {searchingProviders ? "Searching..." : "Find Closest"}
                    </button>
                  </div>

                  {searchingProviders && (
                    <div className="rounded-xl border border-[#E9E8E4] bg-white px-3.5 py-2.5 text-xs text-[#57554F]">
                      Searching &amp; ranking closest verified providers near you...
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {providers.map((p, idx) => (
                      <label
                        key={p.id}
                        className={`rounded-2xl border p-3.5 cursor-pointer text-xs space-y-1 transition-colors ${selectedProviderId === p.id
                          ? "border-[#1C1B19] bg-white ring-1 ring-[#1C1B19]"
                          : "border-[#E9E8E4] bg-white/80 hover:border-[#D6D4CE]"
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-medium text-[#1A1917]">
                          <div className="flex items-center gap-2">
                            <input
                              type="radio"
                              name="provider"
                              value={p.id}
                              checked={selectedProviderId === p.id}
                              onChange={() => setSelectedProviderId(p.id)}
                            />
                            {p.name}
                          </div>
                          <span className="rounded-full bg-[#ECF3EE] text-[#26523D] px-2 py-0.5 text-[10px] font-semibold">
                            {p.distanceKm != null
                              ? `${p.distanceKm} km`
                              : idx === 0
                                ? "Best Match"
                                : "Nearby"}
                          </span>
                        </div>
                        <p className="text-[#57554F] pl-5">{p.addressLabel}</p>
                        {p.phoneLabel && (
                          <p className="text-[#57554F] pl-5">
                            Contact: {p.phoneLabel}
                            {p.operatingHours ? ` · ${p.operatingHours}` : ""}
                          </p>
                        )}
                        {(p.hourlyRateLabel || p.serviceArea) && (
                          <p className="text-[#57554F] pl-5">
                            {[p.hourlyRateLabel, p.serviceArea]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        <p className="text-[#26523D] pl-5">
                          {p.bio ?? p.availabilityLabel}
                          {p.isDistant ? " · Transport suggested" : ""}
                        </p>
                      </label>
                    ))}
                  </div>

                  {(() => {
                    const selected = providers.find(
                      (p) => p.id === selectedProviderId
                    );
                    if (!selected || selected.latitude == null || selected.longitude == null) {
                      return null;
                    }
                    return <OlaMap places={[selected]} />;
                  })()}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Preferred time window
                  </label>
                  <input
                    type="text"
                    value={preferredTimeWindow}
                    onChange={(e) => setPreferredTimeWindow(e.target.value)}
                    className="w-full rounded-lg border border-[#d6cfc2] bg-white px-3 py-2 text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium pt-5">
                  <input
                    type="checkbox"
                    checked={needsTransport}
                    onChange={(e) => setNeedsTransport(e.target.checked)}
                  />
                  Include transport coordination request
                </label>
              </div>

              {hasProviderStep && (
                <label className="flex items-center gap-2 text-xs text-[#1c2421]">
                  <input
                    type="checkbox"
                    checked={shareSummaryWithProvider}
                    onChange={(e) =>
                      setShareSummaryWithProvider(e.target.checked)
                    }
                  />
                  Share non-medical scheduling summary with selected demo
                  provider (requires Provider summary sharing permission)
                </label>
              )}

              <p className="text-xs text-[#55625d]">
                Approving will notify the family coordinator (Aarav Sharma) and
                create a trackable coordination task.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => handleApprove(latestPlan.id)}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1C1B19] px-5 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#121110] disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Approve &amp; coordinate
                </button>
                <button
                  onClick={() => handleReject(latestPlan.id)}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#d6cfc2] bg-white px-4 py-2.5 text-sm font-medium text-[#55625d] hover:text-rose-800"
                >
                  <XCircle className="w-4 h-4" />
                  Decline plan
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Coordination Tasks */}
      {request.tasks.length > 0 && (
        <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
          <h2 className="text-base font-semibold">Coordination Tasks</h2>
          {request.tasks.map((task) => (
            <div
              key={task.id}
              className="rounded-xl border border-[#e4dfd5] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {task.type.replace(/_/g, " ")}
                  </span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-[#eaf4f0] text-[#1b6b52]">
                    {task.status}
                  </span>
                </div>
                <p className="text-xs text-[#55625d]">
                  Assigned to:{" "}
                  {task.assignedToUser?.displayName ?? "Family Coordinator"} ·
                  Ref: {task.externalReference}
                </p>
                {task.selectedProvider && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs text-[#57554F]">
                      Provider: <strong className="text-[#1A1917]">{task.selectedProvider.name}</strong>
                      {task.selectedProvider.phoneLabel
                        ? ` · ${task.selectedProvider.phoneLabel}`
                        : ""}
                      {task.providerDistanceKm != null
                        ? ` (${task.providerDistanceKm} km)`
                        : ""}
                    </p>
                    {task.providerStatus && (
                      <p className="text-xs font-medium text-[#26523D]">
                        Provider status:{" "}
                        {task.providerStatus === "ACCEPTED"
                          ? "Accepted & Connected ✓"
                          : task.providerStatus === "DECLINED"
                            ? "Declined (Auto-fallback triggered)"
                            : "Awaiting Provider Acceptance"}
                      </p>
                    )}
                    {task.initialTemplate && (
                      <p className="text-xs bg-[#F5F4F0] border border-[#E9E8E4] rounded-xl p-2.5 text-[#57554F]">
                        {task.initialTemplate}
                      </p>
                    )}
                    {task.status !== "COMPLETED" && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            handleDispatchChannel(
                              task.id,
                              "SMS",
                              task.selectedProvider?.phoneLabel,
                              task.initialTemplate
                            )
                          }
                          className="rounded-lg border border-[#D6D4CE] bg-[#F5F4F0] px-2.5 py-1 text-xs font-medium text-[#1A1917] hover:border-[#1C1B19]"
                        >
                          {task.smsSentAt ? "Resend SMS" : "Send SMS"}
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            handleDispatchChannel(
                              task.id,
                              "WHATSAPP",
                              task.selectedProvider?.phoneLabel,
                              task.initialTemplate
                            )
                          }
                          className="rounded-lg border border-[#D6D4CE] bg-[#F5F4F0] px-2.5 py-1 text-xs font-medium text-[#1A1917] hover:border-[#1C1B19]"
                        >
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() =>
                            handleDispatchChannel(task.id, "IN_APP")
                          }
                          className="rounded-lg border border-[#D6D4CE] bg-[#F5F4F0] px-2.5 py-1 text-xs font-medium text-[#1A1917] hover:border-[#1C1B19]"
                        >
                          In-App Ping
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {task.preferredTimeWindow && (
                  <p className="text-xs text-[#57554F]">
                    Window: {task.preferredTimeWindow} · Transport:{" "}
                    {task.needsTransport ? "Requested" : "Not needed"}
                  </p>
                )}
              </div>

              {task.status !== "COMPLETED" && (
                <div className="shrink-0 flex flex-wrap gap-2">
                  <button
                    onClick={() => handleClaimTask(task.id)}
                    disabled={actionBusy}
                    className="rounded-xl border border-[#D6D4CE] bg-white px-3 py-2 text-xs font-medium text-[#1A1917] hover:border-[#1C1B19] disabled:opacity-60"
                  >
                    Claim as {persona.name.split(" ")[0]}
                  </button>
                  <button
                    onClick={() => handleReassignTask(task.id, "user_priya")}
                    disabled={actionBusy}
                    className="rounded-xl border border-[#D6D4CE] bg-white px-3 py-2 text-xs font-medium text-[#57554F] hover:border-[#1C1B19] disabled:opacity-60"
                  >
                    Backup: Priya
                  </button>
                  <button
                    onClick={() => handleCompleteTask(task.id)}
                    disabled={actionBusy}
                    className="rounded-xl bg-[#1C1B19] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#121110] disabled:opacity-60"
                  >
                    Mark completed
                  </button>
                </div>
              )}

              {task.selectedProvider &&
                (task.status === "IN_PROGRESS" ||
                  task.status === "COMPLETED") && (
                  <div className="w-full rounded-xl border border-[#e4dfd5] bg-[#faf8f5] p-3.5 space-y-2.5 mt-2">
                    <p className="text-xs font-semibold text-[#1c2421]">
                      Rate {task.selectedProvider.name}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-0.5"
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`w-5 h-5 ${star <= reviewRating
                                ? "text-amber-500 fill-amber-500"
                                : "text-[#d6cfc2]"
                              }`}
                          />
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Optional feedback for the provider..."
                      className="w-full rounded-lg border border-[#d6cfc2] bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={async () => {
                        setActionBusy(true);
                        setError(null);
                        try {
                          await apiFetch(
                            `/api/coordination-tasks/${task.id}/review`,
                            persona.id,
                            {
                              method: "POST",
                              body: JSON.stringify({
                                rating: reviewRating,
                                comment: reviewComment.trim() || undefined,
                              }),
                            }
                          );
                          setReviewSavedTaskId(task.id);
                          setReviewComment("");
                          await loadDetail();
                        } catch (err) {
                          setError(
                            err instanceof Error
                              ? err.message
                              : "Could not save review"
                          );
                        } finally {
                          setActionBusy(false);
                        }
                      }}
                      className="rounded-lg border border-[#d6cfc2] bg-white px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52]"
                    >
                      {reviewSavedTaskId === task.id
                        ? "Review Saved ✓"
                        : "Submit Rating & Review"}
                    </button>
                  </div>
                )}
            </div>
          ))}
        </section>
      )}

      {/* Family Connect: Care Circle Notes */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-4">
        <h2 className="text-base font-semibold">Care Circle Notes</h2>
        <div className="space-y-2.5">
          {(request.comments ?? []).length === 0 ? (
            <p className="text-xs text-[#55625d]">
              No care-circle notes yet. Leave a quick update for the family.
            </p>
          ) : (
            (request.comments ?? []).map((c) => (
              <div
                key={c.id}
                className="rounded-xl bg-[#faf8f5] border border-[#e4dfd5] p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between text-[#55625d]">
                  <strong className="text-[#1c2421]">
                    {c.author.displayName}
                  </strong>
                  <span>{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-[#1c2421]">{c.body}</p>
              </div>
            ))
          )}
        </div>
        <form onSubmit={handlePostComment} className="flex gap-2">
          <input
            type="text"
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            placeholder="Share a quick check-in or coordination note..."
            className="flex-1 rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={actionBusy || !commentBody.trim()}
            className="rounded-xl bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white hover:bg-[#14533f] disabled:opacity-50"
          >
            Post note
          </button>
        </form>
      </section>

      {/* S06 Activity Timeline */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
        <h2 className="text-base font-semibold flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#1b6b52]" />
          Request Timeline
        </h2>
        <div className="divide-y divide-[#f0ece3]">
          {request.activityEvents.map((ev) => (
            <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm">{ev.summary}</p>
                <p className="text-xs text-[#55625d] mt-0.5">
                  {ev.actor?.displayName ?? "System"} ·{" "}
                  {new Date(ev.createdAt).toLocaleString()}
                </p>
              </div>
              <span className="text-[11px] font-mono bg-[#f7f5f0] px-2 py-0.5 rounded text-[#55625d]">
                {ev.eventType}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

