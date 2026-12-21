"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  PlusCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { familyMemberUrl, requestDetailUrl } from "@/lib/detail-links";
import { usePersona } from "@/components/AppShell";

interface FamilyDashboardData {
  id: string;
  name: string;
  profiles: Array<{
    id: string;
    displayName: string;
    relationshipLabel: string;
    preferredContactMethod: string;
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
      preferredTimeWindow: string | null;
      assignedToUser: { id: string; displayName: string } | null;
      selectedProvider: { id: string; name: string } | null;
    }>;
  }>;
  activityEvents: Array<{
    id: string;
    eventType: string;
    summary: string;
    createdAt: string;
    actor: { displayName: string } | null;
  }>;
}

const PERSONA_HINTS: Record<string, string> = {
  user_meera:
    "You can submit assistance requests and control who sees your care preferences.",
  user_aarav:
    "You coordinate approved requests, assign backup helpers, and track completion.",
  user_priya:
    "You can claim approved care tasks and post care-circle notes for the family.",
};

const SCOPE_SHORT_LABELS: Record<string, string> = {
  ASSISTANCE_NOTES: "Notes",
  CONTACT_COORDINATION: "Contact",
  LOCATION_SHARE: "Location",
  PROVIDER_SUMMARY_SHARE: "Provider",
};

const STATUS_STYLES: Record<string, string> = {
  SUBMITTED: "bg-[#F1F0EC] text-[#43413C]",
  AWAITING_APPROVAL: "bg-[#F7F1E3] text-[#7B5B18]",
  IN_PROGRESS: "bg-[#EEF2F7] text-[#354B6E]",
  COMPLETED: "bg-[#ECF3EE] text-[#26523D]",
  REJECTED: "bg-[#F6ECEE] text-[#7F303D]",
};

export default function FamilyHomePage() {
  const { persona, familyId, sessionReady } = usePersona();
  const [data, setData] = useState<FamilyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [taskBusyId, setTaskBusyId] = useState<string | null>(null);

  const handleTaskAction = async (
    taskId: string,
    action: "claim" | "complete"
  ) => {
    setTaskBusyId(taskId);
    try {
      await apiFetch(`/api/coordination-tasks/${taskId}/${action}`, persona.id, {
        method: "POST",
        body: "{}",
      });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update the task.");
    } finally {
      setTaskBusyId(null);
    }
  };

  const loadDashboard = async () => {
    if (!persona.id || !familyId) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<FamilyDashboardData>(
        `/api/families/${familyId}`,
        persona.id
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, [persona.id, familyId]);

  if (!sessionReady || loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
        <div className="h-48 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
      </div>
    );
  }

  if (!persona.id || !familyId) {
    return (
      <div className="space-y-6">
        <section className="rounded-3xl bg-[#1C1B19] text-[#FAF9F6] p-8 shadow-sm space-y-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FAF9F6] bg-white/10 px-2.5 py-1 rounded-full">
            <ShieldCheck className="w-3.5 h-3.5" />
            Consent-first family care coordination
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAF9F6]">
            Welcome to DailyHelpz
          </h1>
          <p className="text-sm text-[#A8A49C] max-w-xl">
            Sign in or create a Family Member or Service Provider account to
            coordinate nearby care, manage invite codes, and track responses in
            real time.
          </p>
          <div className="pt-2">
            <Link
              href={persona.id ? "/family" : "/auth"}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#FAF9F6] px-5 py-3 text-sm font-semibold text-[#1A1917] hover:bg-[#F3F2EE]"
            >
              {persona.id ? "Enter a family invite code" : "Sign in or Create Account"}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-white border border-rose-200 p-6 space-y-3">
        <h2 className="font-semibold text-rose-900">
          Unable to load family dashboard
        </h2>
        <p className="text-sm text-[#55625d]">{error ?? "Unknown error"}</p>
        <button
          onClick={loadDashboard}
          className="rounded-lg bg-[#1b6b52] px-4 py-2 text-sm font-medium text-white hover:bg-[#14533f]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dark Hero Care-Circle Card (matching Mobile Home) */}
      <section className="rounded-3xl bg-[#1C1B19] text-[#FAF9F6] p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FAF9F6] bg-white/10 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Consent-first coordination
            </span>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-[#FAF9F6]">
              {data.name}
            </h1>
            <p className="text-sm text-[#A8A49C] mt-1">
              Signed in as{" "}
              <strong className="text-[#FAF9F6]">{persona.name}</strong> (
              {persona.roleLabel}).{" "}
              <span>{PERSONA_HINTS[persona.id] ?? ""}</span>
            </p>
          </div>

          <Link
            href="/requests/new"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#FAF9F6] px-5 py-3 text-sm font-semibold text-[#1A1917] hover:bg-[#F3F2EE] transition-colors shadow-xs"
          >
            <PlusCircle className="w-4 h-4" />
            Request assistance
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10">
          <div className="rounded-2xl bg-[#2A2926] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#A8A49C]">Care Circle</p>
            <p className="text-lg font-semibold text-[#FAF9F6] tabular-nums">
              {data.profiles.length}
            </p>
          </div>
          <div className="rounded-2xl bg-[#2A2926] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#A8A49C]">
              Open Requests
            </p>
            <p className="text-lg font-semibold text-[#FAF9F6] tabular-nums">
              {
                data.requests.filter(
                  (r) => !["COMPLETED", "CANCELLED", "REJECTED"].includes(r.status)
                ).length
              }
            </p>
          </div>
          <div className="rounded-2xl bg-[#2A2926] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#A8A49C]">
              Active Tasks
            </p>
            <p className="text-lg font-semibold text-[#FAF9F6] tabular-nums">
              {
                data.requests
                  .flatMap((r) => r.tasks ?? [])
                  .filter(
                    (t) => t.status === "PENDING" || t.status === "IN_PROGRESS"
                  ).length
              }
            </p>
          </div>
        </div>
      </section>

      {/* Needs Your Approval Callout */}
      {data.requests.some((r) => r.status === "AWAITING_APPROVAL") && (
        <section className="rounded-2xl bg-[#F7F1E3] border border-[#E8DCC2] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#7B5B18]">
              Needs Your Approval
            </p>
            <p className="text-sm font-medium text-[#1A1917] mt-0.5">
              {
                data.requests.filter((r) => r.status === "AWAITING_APPROVAL")
                  .length
              }{" "}
              assistance plan(s) waiting for explicit family review before
              coordinating.
            </p>
          </div>
          <Link
            href={requestDetailUrl(
              data.requests.find((r) => r.status === "AWAITING_APPROVAL")!.id
            )}
            className="shrink-0 rounded-xl bg-[#1C1B19] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#121110]"
          >
            Review &amp; approve →
          </Link>
        </section>
      )}

      {/* Active Care Tasks — Who Can Help? (Lotsa Helping Hands / ianacare inspired) */}
      {(() => {
        const activeTasks = data.requests.flatMap((req) =>
          (req.tasks ?? [])
            .filter((t) => t.status === "PENDING" || t.status === "IN_PROGRESS")
            .map((t) => ({ ...t, requestId: req.id, requesterName: req.requesterProfile.displayName }))
        );
        if (activeTasks.length === 0) return null;
        return (
          <section className="space-y-3">
            <h2 className="text-base font-semibold">
              Active Care Tasks — Who Can Help?
            </h2>
            <div className="space-y-2.5">
              {activeTasks.map((task) => (
                <div
                  key={task.id}
                  className="rounded-xl bg-white border border-[#e4dfd5] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <Link
                      href={requestDetailUrl(task.requestId)}
                      className="text-sm font-medium text-[#1c2421] hover:text-[#1b6b52]"
                    >
                      {task.type.replace(/_/g, " ")} for {task.requesterName}
                    </Link>
                    <p className="text-xs text-[#55625d]">
                      Assigned to:{" "}
                      <strong className="text-[#1c2421]">
                        {task.assignedToUser?.displayName ?? "Unclaimed"}
                      </strong>
                      {task.selectedProvider
                        ? ` · ${task.selectedProvider.name}`
                        : ""}
                      {task.preferredTimeWindow
                        ? ` · ${task.preferredTimeWindow}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleTaskAction(task.id, "claim")}
                      disabled={taskBusyId === task.id}
                      className="rounded-xl border border-[#D6D4CE] bg-[#F5F4F0] px-3 py-1.5 text-xs font-medium text-[#1A1917] hover:border-[#1C1B19] disabled:opacity-60"
                    >
                      Claim as {persona.name.split(" ")[0]}
                    </button>
                    <button
                      onClick={() => handleTaskAction(task.id, "complete")}
                      disabled={taskBusyId === task.id}
                      className="rounded-xl bg-[#1C1B19] px-3 py-1.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#121110] disabled:opacity-60"
                    >
                      Mark completed
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );
      })()}

      {/* F3: Family Status Broadcast Digest */}
      {data.activityEvents.some((ev) =>
        [
          "PLAN_APPROVED",
          "TASK_CLAIMED",
          "TASK_REASSIGNED",
          "TASK_COMPLETED",
        ].includes(ev.eventType)
      ) && (
        <section className="rounded-2xl bg-[#F5F4F0] border border-[#E2E0DA] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[#1A1917]">
              Latest Family Updates
            </h2>
            <Link
              href="/activity"
              className="text-xs font-medium text-[#1A1917] hover:underline"
            >
              All updates
            </Link>
          </div>
          <div className="space-y-1.5">
            {data.activityEvents
              .filter((ev) =>
                [
                  "PLAN_APPROVED",
                  "TASK_CLAIMED",
                  "TASK_REASSIGNED",
                  "TASK_COMPLETED",
                ].includes(ev.eventType)
              )
              .slice(0, 2)
              .map((ev) => (
                <p key={ev.id} className="text-sm text-[#1c2421]">
                  • {ev.summary}{" "}
                  <span className="text-xs text-[#55625d]">
                    ({new Date(ev.createdAt).toLocaleTimeString()})
                  </span>
                </p>
              ))}
          </div>
        </section>
      )}

      {/* Family Members & Consent Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Users className="w-4 h-4 text-[#1A1917]" />
            Family members &amp; shared context
          </h2>
          <Link
            href="/family"
            className="text-xs font-medium text-[#1A1917] hover:underline"
          >
            Manage permissions
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.profiles.map((member) => (
            <Link
              key={member.id}
              href={familyMemberUrl(member.id)}
              className="rounded-2xl bg-white border border-[#E9E8E4] p-4 hover:border-[#1C1B19] transition-colors flex flex-col justify-between gap-3"
            >
              <div>
                <div className="font-medium text-[#1c2421]">
                  {member.displayName}
                </div>
                <div className="text-xs text-[#55625d]">
                  {member.relationshipLabel}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#f0ece3]">
                <div className="flex flex-wrap gap-1">
                  {member.consents.length === 0 ? (
                    <span className="text-[11px] text-[#55625d]">
                      No active consents
                    </span>
                  ) : (
                    member.consents.map((c) => (
                      <span
                        key={c.id}
                        className="rounded-full bg-[#eaf4f0] text-[#1b6b52] px-2 py-0.5 text-[10px] font-medium"
                      >
                        {SCOPE_SHORT_LABELS[c.scope] ?? c.scope}
                      </span>
                    ))
                  )}
                </div>
                <span className="shrink-0 text-[#1b6b52] font-medium inline-flex items-center gap-1">
                  Inspect <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Open Assistance Requests */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1b6b52]" />
            Assistance requests
          </h2>
          <Link
            href="/requests"
            className="text-xs font-medium text-[#1b6b52] hover:underline"
          >
            View all
          </Link>
        </div>

        {data.requests.length === 0 ? (
          <div className="rounded-xl bg-white border border-[#e4dfd5] p-6 text-center space-y-2">
            <p className="text-sm text-[#55625d]">
              No assistance requests yet for the {data.name}.
            </p>
            <Link
              href="/requests/new"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1b6b52] hover:underline"
            >
              Create the first request <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {data.requests.slice(0, 5).map((req) => (
              <Link
                key={req.id}
                href={requestDetailUrl(req.id)}
                className="block rounded-xl bg-white border border-[#e4dfd5] p-4 hover:border-[#1b6b52] transition-colors"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#55625d]">
                    {req.requesterProfile.displayName} · {req.category}
                  </span>
                  <span
                    className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
                      STATUS_STYLES[req.status] ?? "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {req.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-medium text-[#1c2421]">
                  {req.normalizedSummary ?? req.originalMessage}
                </p>
                <p className="mt-1 text-xs text-[#1b6b52] font-medium">
                  {req.status === "AWAITING_APPROVAL"
                    ? "Review & approve plan →"
                    : req.status === "IN_PROGRESS"
                    ? "Manage or complete task →"
                    : "Open request & timeline →"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#1b6b52]" />
            Recent activity
          </h2>
          <Link
            href="/activity"
            className="text-xs font-medium text-[#1b6b52] hover:underline"
          >
            Full audit log
          </Link>
        </div>

        <div className="rounded-xl bg-white border border-[#e4dfd5] divide-y divide-[#f0ece3]">
          {data.activityEvents.slice(0, 4).map((ev) => (
            <div key={ev.id} className="p-3.5 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-[#1c2421]">{ev.summary}</p>
                <p className="text-xs text-[#55625d] mt-0.5">
                  {ev.actor?.displayName ?? "System"} ·{" "}
                  {new Date(ev.createdAt).toLocaleString()}
                </p>
              </div>
              <span className="text-[11px] font-mono text-[#55625d] bg-[#f7f5f0] px-2 py-0.5 rounded">
                {ev.eventType}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

