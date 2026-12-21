"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { familyMemberUrl } from "@/lib/detail-links";
import { usePersona } from "@/components/AppShell";
import FamilyAccess from "@/components/FamilyAccess";

interface MemberSummary {
  id: string;
  displayName: string;
  relationshipLabel: string;
  preferredContactMethod: string;
  consents: Array<{ id: string; scope: string; status: string }>;
}

interface MembershipItem {
  id: string;
  userId: string;
  role: "OWNER" | "COORDINATOR" | "CAREGIVER" | "MEMBER";
  user: { id: string; displayName: string; email: string };
}

export default function FamilyListPage() {
  return (
    <FamilyAccess requireFamily={false}>
      <FamilyListPageContent />
    </FamilyAccess>
  );
}

function FamilyListPageContent() {
  const { persona, familyId, setFamilyId } = usePersona();
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [memberships, setMemberships] = useState<MembershipItem[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [familyName, setFamilyName] = useState<string>("Family");
  const [joinCode, setJoinCode] = useState("");
  const [joinStatus, setJoinStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    if (!familyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [membersRes, familyRes] = await Promise.all([
        apiFetch<{ members: MemberSummary[] }>(
          `/api/families/${familyId}/members`,
          persona.id
        ),
        apiFetch<{
          id?: string;
          name?: string;
          inviteCode?: string | null;
          memberships?: MembershipItem[];
          family?: {
            id: string;
            name: string;
            inviteCode?: string | null;
            memberships?: MembershipItem[];
          };
        }>(`/api/families/${familyId}`, persona.id),
      ]);
      const fam = familyRes.family ?? familyRes;
      setMembers(membersRes.members ?? []);
      setFamilyName(fam?.name ?? "Your Family");
      setInviteCode(fam?.inviteCode ?? null);
      setMemberships(fam?.memberships ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your family.");
    } finally {
      setLoading(false);
    }
  }, [persona.id, familyId]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOwner =
    memberships.find((m) => m.userId === persona.id)?.role === "OWNER";

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoinStatus(null);
    try {
      const res = await apiFetch<{ family: { id: string; name: string } }>(
        "/api/families/join",
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({ inviteCode: joinCode.trim().toUpperCase() }),
        }
      );
      setJoinCode("");
      setJoinStatus(`Joined ${res.family.name}`);
      setFamilyId(res.family.id);
    } catch (err) {
      setJoinStatus(
        err instanceof Error ? err.message : "Could not join family"
      );
    }
  };

  const handleRoleChange = async (
    membershipId: string,
    role: "OWNER" | "COORDINATOR" | "CAREGIVER" | "MEMBER"
  ) => {
    try {
      await apiFetch(
        `/api/families/${familyId}/members/${membershipId}/role`,
        persona.id,
        { method: "PATCH", body: JSON.stringify({ role }) }
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update the family role.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">
            {familyName} · Family &amp; Consents
          </h1>
          <p className="text-sm text-[#55625d]">
            Share your invite code, manage owner roles, and control scoped permissions.
          </p>
        </div>
        {inviteCode && (
          <div className="rounded-xl bg-[#1C1B19] text-[#FAF9F6] px-4 py-2 text-xs">
            <span className="opacity-75 mr-2">Invite Code:</span>
            <span className="font-mono font-bold tracking-wider">
              {inviteCode}
            </span>
          </div>
        )}
      </div>

      <form
        onSubmit={handleJoin}
        className="rounded-2xl bg-white border border-[#e4dfd5] p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-[#57554F]">
          <KeyRound className="w-4 h-4 text-[#1C1B19]" />
          {familyId ? "Join another family" : "Join a family"}
        </div>
        <input
          type="text"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value)}
          placeholder="Enter invite code (e.g. DHZ-482910)"
          className="flex-1 rounded-xl border border-[#D6D4CE] bg-[#F5F4F0] px-3 py-1.5 text-xs uppercase"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#1C1B19] px-4 py-1.5 text-xs font-medium text-[#FAF9F6]"
        >
          Join Family
        </button>
        {joinStatus && (
          <span className="text-xs text-[#26523D]">{joinStatus}</span>
        )}
      </form>

      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}

      {isOwner && memberships.length > 0 && (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-5 space-y-3">
          <h2 className="text-sm font-semibold">Owner Access Controls</h2>
          <div className="divide-y divide-[#f0ece3]">
            {memberships.map((ms) => (
              <div
                key={ms.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-medium">{ms.user.displayName}</p>
                  <p className="text-xs text-[#55625d]">{ms.user.email}</p>
                </div>
                <select
                  value={ms.role}
                  onChange={(e) =>
                    handleRoleChange(
                      ms.id,
                      e.target.value as
                        | "OWNER"
                        | "COORDINATOR"
                        | "CAREGIVER"
                        | "MEMBER"
                    )
                  }
                  className="rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-2.5 py-1 text-xs font-medium"
                >
                  <option value="OWNER">OWNER</option>
                  <option value="COORDINATOR">COORDINATOR</option>
                  <option value="CAREGIVER">CAREGIVER</option>
                  <option value="MEMBER">MEMBER</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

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
                href={familyMemberUrl(m.id)}
                className="rounded-2xl bg-white border border-[#E9E8E4] p-5 hover:border-[#1C1B19] transition-colors space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="font-semibold text-base">{m.displayName}</h2>
                    <p className="text-xs text-[#57554F]">
                      {m.relationshipLabel}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#26523D] bg-[#ECF3EE] px-2.5 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {activeCount} active
                  </span>
                </div>
                <p className="text-xs text-[#57554F]">
                  Preferred contact: {m.preferredContactMethod}
                </p>
                <div className="text-xs font-medium text-[#1A1917] flex items-center gap-1">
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

