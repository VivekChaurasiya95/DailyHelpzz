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
import { apiFetch, DEFAULT_FAMILY_ID } from "@/lib/api";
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
  SUBMITTED: "bg-slate-100 text-slate-700",
  AWAITING_APPROVAL: "bg-amber-100 text-amber-900",
  IN_PROGRESS: "bg-blue-100 text-blue-900",
  COMPLETED: "bg-emerald-100 text-emerald-900",
  REJECTED: "bg-rose-100 text-rose-900",
};

export default function FamilyHomePage() {
  const { persona } = usePersona();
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
    } finally {
      setTaskBusyId(null);
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<FamilyDashboardData>(
        `/api/families/${DEFAULT_FAMILY_ID}`,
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
  }, [persona.id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
        <div className="h-48 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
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
      {/* Greeting & Primary CTA */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1b6b52] bg-[#eaf4f0] px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Consent-first coordination
            </span>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">
              {data.name}
            </h1>
            <p className="text-sm text-[#55625d] mt-1">
              Signed in as{" "}
              <strong className="text-[#1c2421]">{persona.name}</strong> (
              {persona.roleLabel}).{" "}
              <span>{PERSONA_HINTS[persona.id] ?? ""}</span>
            </p>
          </div>

          <Link
            href="/requests/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b6b52] px-5 py-3 text-sm font-medium text-white hover:bg-[#14533f] transition-colors shadow-sm"
          >
            <PlusCircle className="w-4 h-4" />
            Request assistance
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-[#f0ece3]">
          <div className="rounded-xl bg-[#faf8f5] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#55625d]">Care Circle</p>
            <p className="text-lg font-semibold text-[#1c2421]">
              {data.profiles.length}
            </p>
          </div>
          <div className="rounded-xl bg-[#faf8f5] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#55625d]">
              Open Requests
            </p>
            <p className="text-lg font-semibold text-[#1c2421]">
              {
                data.requests.filter(
                  (r) => !["COMPLETED", "CANCELLED", "REJECTED"].includes(r.status)
                ).length
              }
            </p>
          </div>
          <div className="rounded-xl bg-[#faf8f5] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#55625d]">
              Active Tasks
            </p>
            <p className="text-lg font-semibold text-[#1c2421]">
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

      {/* Needs Your Approval Callout (Medisafe / Connected Caregiver inspired) */}
      {data.requests.some((r) => r.status === "AWAITING_APPROVAL") && (
        <section className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-900">
              Needs Your Approval
            </p>
            <p className="text-sm font-medium text-amber-950 mt-0.5">
              {
                data.requests.filter((r) => r.status === "AWAITING_APPROVAL")
                  .length
              }{" "}
              assistance plan(s) waiting for explicit family review before
              coordinating.
            </p>
          </div>
          <Link
            href={`/requests/${
              data.requests.find((r) => r.status === "AWAITING_APPROVAL")!.id
            }`}
            className="shrink-0 rounded-xl bg-amber-900 px-4 py-2 text-xs font-medium text-white hover:bg-amber-950"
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
                      href={`/requests/${task.requestId}`}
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
                      className="rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52] disabled:opacity-60"
                    >
                      Claim as {persona.name.split(" ")[0]}
                    </button>
                    <button
                      onClick={() => handleTaskAction(task.id, "complete")}
                      disabled={taskBusyId === task.id}
                      className="rounded-lg bg-[#1b6b52] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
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
        <section className="rounded-2xl bg-[#f7fbf9] border border-[#d6ebe2] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[#1b6b52]">
              Latest Family Updates
            </h2>
            <Link
              href="/activity"
              className="text-xs font-medium text-[#1b6b52] hover:underline"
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
            <Users className="w-4 h-4 text-[#1b6b52]" />
            Family members &amp; shared context
          </h2>
          <Link
            href="/family"
            className="text-xs font-medium text-[#1b6b52] hover:underline"
          >
            Manage permissions
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.profiles.map((member) => (
            <Link
              key={member.id}
              href={`/family/${member.id}`}
              className="rounded-xl bg-white border border-[#e4dfd5] p-4 hover:border-[#1b6b52] transition-colors flex flex-col justify-between gap-3"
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
                href={`/requests/${req.id}`}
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

