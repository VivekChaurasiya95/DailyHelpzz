"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Info,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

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
      assignedToUser: { displayName: string } | null;
      selectedProvider: {
        id: string;
        name: string;
        addressLabel: string;
        isDemoData: boolean;
      } | null;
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
    category: string;
    addressLabel: string;
    availabilityLabel: string;
    isDemoData: boolean;
  }>;
}

export default function RequestDetailPage() {
  const params = useParams<{ requestId: string }>();
  const { persona } = usePersona();
  const [data, setData] = useState<RequestDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [selectedProviderId, setSelectedProviderId] = useState(
    "prov_greenwood_clinic"
  );
  const [preferredTimeWindow, setPreferredTimeWindow] = useState(
    "Tomorrow, 9:30 AM - 11:00 AM"
  );
  const [needsTransport, setNeedsTransport] = useState(true);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<RequestDetailResponse>(
        `/api/assistance-requests/${params.requestId}`,
        persona.id
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load request");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
  }, [params.requestId, persona.id]);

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

        <div className="rounded-xl bg-[#f7f5f0] p-3.5 text-sm">
          <span className="text-xs font-medium text-[#55625d] block mb-1">
            Original request
          </span>
          “{request.originalMessage}”
        </div>

        <div className="flex flex-wrap gap-3 text-xs text-[#55625d]">
          <span>
            Intent: <strong className="text-[#1c2421]">{request.category}</strong>
          </span>
          <span>·</span>
          <span>
            Advisory urgency:{" "}
            <strong className="text-[#1c2421]">{request.urgencyLabel}</strong>
          </span>
        </div>
      </section>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
          {error}
        </div>
      )}

      {/* S04 Understanding & Plan */}
      {latestPlan && (
        <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              Proposed Assistance Plan (v{latestPlan.version})
            </h2>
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
                  <span className="font-mono text-[11px]">{ctx.scope}</span>:{" "}
                  {ctx.label}
                </li>
              ))}
            </ul>
          </div>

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
                  className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    step.requiresApproval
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
            <div className="rounded-xl border-2 border-[#1b6b52]/30 bg-[#f7fbf9] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-[#1c2421]">
                Approval Review — Confirm before coordinating
              </h3>

              {hasProviderStep && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#1c2421]">
                      Select a clinic / partner option
                    </label>
                    <span className="text-[11px] font-medium bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                      Demo data
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {providers.map((p) => (
                      <label
                        key={p.id}
                        className={`rounded-xl border p-3 cursor-pointer text-xs space-y-1 ${
                          selectedProviderId === p.id
                            ? "border-[#1b6b52] bg-white ring-1 ring-[#1b6b52]"
                            : "border-[#e4dfd5] bg-white/70"
                        }`}
                      >
                        <div className="flex items-center gap-2 font-medium text-[#1c2421]">
                          <input
                            type="radio"
                            name="provider"
                            value={p.id}
                            checked={selectedProviderId === p.id}
                            onChange={() => setSelectedProviderId(p.id)}
                          />
                          {p.name}
                        </div>
                        <p className="text-[#55625d] pl-5">{p.addressLabel}</p>
                        <p className="text-[#1b6b52] pl-5">
                          {p.availabilityLabel}
                        </p>
                      </label>
                    ))}
                  </div>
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

              <p className="text-xs text-[#55625d]">
                Approving will notify the family coordinator (Aarav Sharma) and
                create a trackable coordination task.
              </p>

              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => handleApprove(latestPlan.id)}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1b6b52] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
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
                  <p className="text-xs text-[#55625d]">
                    Provider: {task.selectedProvider.name} (
                    {task.selectedProvider.isDemoData ? "Demo data" : "Verified"}
                    )
                  </p>
                )}
                {task.preferredTimeWindow && (
                  <p className="text-xs text-[#55625d]">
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
                    className="rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52] disabled:opacity-60"
                  >
                    Claim as {persona.name.split(" ")[0]}
                  </button>
                  <button
                    onClick={() => handleReassignTask(task.id, "user_priya")}
                    disabled={actionBusy}
                    className="rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-xs font-medium text-[#55625d] hover:border-[#1b6b52] disabled:opacity-60"
                  >
                    Backup: Priya
                  </button>
                  <button
                    onClick={() => handleCompleteTask(task.id)}
                    disabled={actionBusy}
                    className="rounded-xl bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
                  >
                    Mark completed
                  </button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}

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

