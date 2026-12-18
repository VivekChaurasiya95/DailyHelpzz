"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PlusCircle } from "lucide-react";
import { apiFetch, DEFAULT_FAMILY_ID } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

interface RequestSummary {
  id: string;
  category: string;
  originalMessage: string;
  normalizedSummary: string | null;
  status: string;
  createdAt: string;
  requesterProfile: { displayName: string };
}

export default function RequestsListPage() {
  const { persona } = usePersona();
  const [requests, setRequests] = useState<RequestSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ requests: RequestSummary[] }>(
      `/api/families/${DEFAULT_FAMILY_ID}`,
      persona.id
    )
      .then((res) => setRequests(res.requests))
      .finally(() => setLoading(false));
  }, [persona.id]);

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

      {loading ? (
        <div className="h-32 rounded-xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : requests.length === 0 ? (
        <div className="rounded-xl bg-white border border-[#e4dfd5] p-6 text-center text-sm text-[#55625d]">
          No requests yet. Create one to start the coordination flow.
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <Link
              key={req.id}
              href={`/requests/${req.id}`}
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

