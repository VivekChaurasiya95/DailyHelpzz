"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { requestDetailUrl } from "@/lib/detail-links";
import { usePersona } from "@/components/AppShell";
import FamilyAccess from "@/components/FamilyAccess";

interface RequestSummary {
  id: string;
  category: string;
  originalMessage: string;
  normalizedSummary: string | null;
  status: string;
  createdAt: string;
  requesterProfile: { displayName: string };
}

const STATUS_FILTERS = [
  { label: "All", value: "ALL" },
  { label: "Needs Approval", value: "AWAITING_APPROVAL" },
  { label: "In Progress", value: "IN_PROGRESS" },
  { label: "Completed", value: "COMPLETED" },
];

export default function RequestsListPage() {
  return (
    <FamilyAccess>
      <RequestsListPageContent />
    </FamilyAccess>
  );
}

function RequestsListPageContent() {
  const { persona, familyId } = usePersona();
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ requests: RequestSummary[] }>(
        `/api/families/${familyId}`,
        persona.id
      );
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests");
    } finally {
      setLoading(false);
    }
  }, [persona.id, familyId]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Assistance Requests</h1>
          <p className="text-sm text-[#55625d]">
            Track every request from understanding through approval and completion.
          </p>
        </div>
        <Link
          href="/requests/new"
          className="inline-flex items-center gap-2 rounded-xl bg-[#1b6b52] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#14533f]"
        >
          <PlusCircle className="w-4 h-4" />
          New request
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setStatusFilter(f.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
              statusFilter === f.value
                ? "bg-[#1b6b52] text-white border-[#1b6b52]"
                : "bg-white text-[#55625d] border-[#d6cfc2] hover:border-[#1b6b52]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-32 rounded-xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : error ? (
        <div className="rounded-xl bg-white border border-rose-200 p-6 space-y-2">
          <p className="text-sm font-medium text-rose-900">{error}</p>
          <button
            onClick={loadRequests}
            className="rounded-lg bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-xl bg-white border border-[#e4dfd5] p-6 text-center text-sm text-[#55625d]">
          No requests yet. Create one to start the coordination flow.
        </div>
      ) : (
        <div className="space-y-3">
          {requests
            .filter(
              (req) => statusFilter === "ALL" || req.status === statusFilter
            )
            .map((req) => (
            <Link
              key={req.id}
              href={requestDetailUrl(req.id)}
              className="block rounded-xl bg-white border border-[#e4dfd5] p-4 hover:border-[#1b6b52] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#55625d]">
                <span>
                  {req.requesterProfile.displayName} · {req.category}
                </span>
                <span className="font-medium text-[#1c2421]">
                  {req.status.replace(/_/g, " ")}
                </span>
              </div>
              <p className="mt-1.5 font-medium text-[#1c2421]">
                {req.normalizedSummary ?? req.originalMessage}
              </p>
              <p className="mt-1 text-xs text-[#55625d]">
                Created {new Date(req.createdAt).toLocaleString()}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

