"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import { DEMO_USERS } from "@dailyhelpz/shared";

interface ProfileConsentsResponse {
  profile: {
    id: string;
    displayName: string;
    relationshipLabel: string;
    preferredContactMethod: string;
    assistanceNotes: string | null;
    preferredClinicLabel: string | null;
    accessibilityNeeds: string | null;
    preferredTimeWindow: string | null;
  };
  consents: Array<{
    id: string;
    scope: string;
    purpose: string;
    status: string;
    grantedAt: string;
    revokedAt: string | null;
    granteeUser: { id: string; displayName: string };
  }>;
}

const ALL_SCOPES = [
  {
    scope: "ASSISTANCE_NOTES",
    purpose:
      "Allow coordinator and planner to read scheduling and accessibility preferences.",
  },
  {
    scope: "CONTACT_COORDINATION",
    purpose: "Allow DailyHelpz to notify the family coordinator after approval.",
  },
  {
    scope: "LOCATION_SHARE",
    purpose:
      "Share approximate pickup neighborhood during an approved transport or urgent simulation.",
  },
];

export default function MemberDetailPage() {
  const params = useParams<{ profileId: string }>();
  const { persona } = usePersona();
  const [data, setData] = useState<ProfileConsentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<ProfileConsentsResponse>(
        `/api/profiles/${params.profileId}/consents`,
        persona.id
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [params.profileId, persona.id]);

  const handleRevoke = async (consentId: string) => {
    setBusy(true);
    try {
      await apiFetch(`/api/consents/${consentId}/revoke`, persona.id, {
        method: "POST",
        body: "{}",
      });
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleGrant = async (scope: string, purpose: string) => {
    setBusy(true);
    try {
      await apiFetch(
        `/api/profiles/${params.profileId}/consents`,
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            granteeUserId: DEMO_USERS.AARAV,
            scope,
            purpose,
          }),
        }
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="h-48 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-2">
        <h1 className="text-xl font-semibold">{data.profile.displayName}</h1>
        <p className="text-sm text-[#55625d]">
          {data.profile.relationshipLabel} · Preferred contact:{" "}
          {data.profile.preferredContactMethod}
        </p>

        <div className="pt-3 mt-3 border-t border-[#f0ece3]">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[#55625d] mb-2">
            Consented Care Context
          </h2>
          {data.profile.assistanceNotes ||
          data.profile.preferredClinicLabel ||
          data.profile.accessibilityNeeds ||
          data.profile.preferredTimeWindow ? (
            <div className="bg-[#f7fbf9] border border-[#d6ebe2] rounded-xl p-4 space-y-2 text-sm text-[#1c2421]">
              {data.profile.preferredClinicLabel && (
                <p>
                  <span className="text-xs text-[#55625d]">Preferred clinic:</span>{" "}
                  <strong>{data.profile.preferredClinicLabel}</strong>
                </p>
              )}
              {data.profile.preferredTimeWindow && (
                <p>
                  <span className="text-xs text-[#55625d]">Preferred window:</span>{" "}
                  <strong>{data.profile.preferredTimeWindow}</strong>
                </p>
              )}
              {data.profile.accessibilityNeeds && (
                <p>
                  <span className="text-xs text-[#55625d]">Accessibility:</span>{" "}
                  <strong>{data.profile.accessibilityNeeds}</strong>
                </p>
              )}
              {data.profile.assistanceNotes && (
                <p className="text-xs text-[#55625d] pt-1 border-t border-[#d6ebe2]">
                  {data.profile.assistanceNotes}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Hidden — ASSISTANCE_NOTES consent is not currently granted.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-4">
        <h2 className="text-base font-semibold">Scoped Permissions</h2>
        <div className="space-y-3">
          {ALL_SCOPES.map((item) => {
            const active = data.consents.find(
              (c) => c.scope === item.scope && c.status === "GRANTED"
            );
            return (
              <div
                key={item.scope}
                className="rounded-xl border border-[#e4dfd5] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold">
                      {item.scope}
                    </span>
                    {active ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full">
                        <ShieldCheck className="w-3 h-3" /> GRANTED
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full">
                        REVOKED / NOT GRANTED
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#55625d]">{item.purpose}</p>
                </div>

                {active ? (
                  <button
                    onClick={() => handleRevoke(active.id)}
                    disabled={busy}
                    className="shrink-0 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-900 hover:bg-rose-100 disabled:opacity-60"
                  >
                    Revoke
                  </button>
                ) : (
                  <button
                    onClick={() => handleGrant(item.scope, item.purpose)}
                    disabled={busy}
                    className="shrink-0 rounded-lg bg-[#1b6b52] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
                  >
                    Grant
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

