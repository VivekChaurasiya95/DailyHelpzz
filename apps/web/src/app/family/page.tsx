"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { apiFetch, DEFAULT_FAMILY_ID } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

interface MemberSummary {
  id: string;
  displayName: string;
  relationshipLabel: string;
  preferredContactMethod: string;
  consents: Array<{ id: string; scope: string; status: string }>;
}

export default function FamilyListPage() {
  const { persona } = usePersona();
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ members: MemberSummary[] }>(
      `/api/families/${DEFAULT_FAMILY_ID}/members`,
      persona.id
    )
      .then((res) => setMembers(res.members))
      .finally(() => setLoading(false));
  }, [persona.id]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Family &amp; Consents</h1>
        <p className="text-sm text-[#55625d]">
          Inspect member profiles and manage scoped, revocable permissions.
        </p>
      </div>

      {loading ? (
        <div className="h-32 rounded-xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {members.map((m) => {
            const activeCount = m.consents.filter(
              (c) => c.status === "GRANTED"
            ).length;
            return (
              <Link
                key={m.id}
                href={`/family/${m.id}`}
                className="rounded-2xl bg-white border border-[#e4dfd5] p-5 hover:border-[#1b6b52] transition-colors space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-semibold text-base">{m.displayName}</h2>
                    <p className="text-xs text-[#55625d]">
                      {m.relationshipLabel}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1b6b52] bg-[#eaf4f0] px-2.5 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {activeCount} active
                  </span>
                </div>
                <p className="text-xs text-[#55625d]">
                  Preferred contact: {m.preferredContactMethod}
                </p>
                <div className="text-xs font-medium text-[#1b6b52] flex items-center gap-1">
                  Manage permissions <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

