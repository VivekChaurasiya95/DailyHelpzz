"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import FamilyAccess from "@/components/FamilyAccess";

interface ActivityEvent {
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

interface MemberOption {
  userId: string | null;
  displayName: string;
}

export default function ActivityPage() {
  return (
    <FamilyAccess>
      <ActivityPageContent />
    </FamilyAccess>
  );
}

function ActivityPageContent() {
  const { persona, familyId } = usePersona();
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [requests, setRequests] = useState<RequestOption[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [memberFilter, setMemberFilter] = useState("");
  const [requestFilter, setRequestFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (memberFilter) params.set("memberUserId", memberFilter);
      if (requestFilter) params.set("requestId", requestFilter);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const [activityRes, familyRes, membersRes] = await Promise.all([
        apiFetch<{ events: ActivityEvent[] }>(
          `/api/families/${familyId}/activity${qs}`,
          persona.id
        ),
        apiFetch<{ requests: RequestOption[] }>(
          `/api/families/${familyId}`,
          persona.id
        ),
        apiFetch<{ members: MemberOption[] }>(
          `/api/families/${familyId}/members`,
          persona.id
        ),
      ]);
      setEvents(activityRes.events);
      setRequests(familyRes.requests);
      setMembers(membersRes.members);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity");
    } finally {
      setLoading(false);
    }
  }, [persona.id, familyId, memberFilter, requestFilter]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Activity &amp; Audit Log</h1>
          <p className="text-sm text-[#55625d]">
            Every consent change, plan generation, approval, and coordination task
            is recorded with actor and timestamp.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by family member"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-xs font-medium text-[#1c2421]"
          >
            <option value="">All family members</option>
            {members
              .filter((m): m is { userId: string; displayName: string } =>
                Boolean(m.userId)
              )
              .map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.displayName}
                </option>
              ))}
          </select>

          <select
            aria-label="Filter by request"
            value={requestFilter}
            onChange={(e) => setRequestFilter(e.target.value)}
            className="rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-xs font-medium text-[#1c2421] max-w-[220px]"
          >
            <option value="">All requests</option>
            {requests.map((r) => (
              <option key={r.id} value={r.id}>
                {(r.normalizedSummary ?? r.originalMessage).slice(0, 42)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : error ? (
        <div className="rounded-2xl bg-white border border-rose-200 p-6 space-y-2">
          <p className="text-sm font-medium text-rose-900">{error}</p>
          <button
            onClick={loadEvents}
            className="rounded-lg bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-6 text-center text-sm text-[#55625d]">
          No activity events found for this filter.
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] divide-y divide-[#f0ece3]">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-[#1c2421]">{ev.summary}</p>
                <p className="text-xs text-[#55625d] mt-1">
                  Actor: {ev.actor?.displayName ?? "System"} ·{" "}
                  {new Date(ev.createdAt).toLocaleString()}
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-mono bg-[#f7f5f0] px-2.5 py-1 rounded text-[#55625d]">
                {ev.eventType}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

