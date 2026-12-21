"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import DetailRoute from "@/components/DetailRoute";
import { CONSENT_SCOPE_DEFINITIONS, DEMO_USERS } from "@dailyhelpz/shared";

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
    expiresAt: string | null;
    revokedAt: string | null;
    granteeUser: { id: string; displayName: string };
  }>;
}

interface RoutineCheckIn {
  id: string;
  label: string;
  status: string;
  note: string | null;
  createdAt: string;
  recordedByUser: { displayName: string };
}

const ALL_SCOPES = CONSENT_SCOPE_DEFINITIONS;

export default function MemberDetailPage() {
  return (
    <DetailRoute section="family" detailPage="member">
      {(profileId) => <MemberDetail profileId={profileId} />}
    </DetailRoute>
  );
}

function MemberDetail({ profileId }: { profileId: string }) {
  const params = { profileId };
  const { persona } = usePersona();
  const [data, setData] = useState<ProfileConsentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [preferredContactMethod, setPreferredContactMethod] = useState("");
  const [preferredClinicLabel, setPreferredClinicLabel] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] = useState("");
  const [accessibilityNeeds, setAccessibilityNeeds] = useState("");
  const [assistanceNotes, setAssistanceNotes] = useState("");
  const [checkIns, setCheckIns] = useState<RoutineCheckIn[]>([]);
  const [checkInsHidden, setCheckInsHidden] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, checkInRes] = await Promise.all([
        apiFetch<ProfileConsentsResponse>(
          `/api/profiles/${params.profileId}/consents`,
          persona.id
        ),
        apiFetch<{ checkIns: RoutineCheckIn[]; consentHidden: boolean }>(
          `/api/profiles/${params.profileId}/check-ins`,
          persona.id
        ),
      ]);
      setData(res);
      setCheckIns(checkInRes.checkIns);
      setCheckInsHidden(checkInRes.consentHidden);
      setPreferredContactMethod(res.profile.preferredContactMethod);
      setPreferredClinicLabel(res.profile.preferredClinicLabel ?? "");
      setPreferredTimeWindow(res.profile.preferredTimeWindow ?? "");
      setAccessibilityNeeds(res.profile.accessibilityNeeds ?? "");
      setAssistanceNotes(res.profile.assistanceNotes ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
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

  const handleGrant = async (
    scope: string,
    purpose: string,
    hours?: number
  ) => {
    setBusy(true);
    try {
      const expiresAt = hours
        ? new Date(Date.now() + hours * 60 * 60 * 1000).toISOString()
        : undefined;
      await apiFetch(
        `/api/profiles/${params.profileId}/consents`,
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            granteeUserId: DEMO_USERS.AARAV,
            scope,
            purpose,
            ...(expiresAt ? { expiresAt } : {}),
          }),
        }
      );
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const hasNotesConsent = data?.consents.some(
        (c) => c.scope === "ASSISTANCE_NOTES" && c.status === "GRANTED"
      );
      await apiFetch(`/api/profiles/${params.profileId}`, persona.id, {
        method: "PATCH",
        body: JSON.stringify({
          preferredContactMethod,
          ...(hasNotesConsent
            ? {
                preferredClinicLabel: preferredClinicLabel.trim() || null,
                preferredTimeWindow: preferredTimeWindow.trim() || null,
                accessibilityNeeds: accessibilityNeeds.trim() || null,
                assistanceNotes: assistanceNotes.trim() || null,
              }
            : {}),
        }),
      });
      setEditing(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update profile");
    } finally {
      setBusy(false);
    }
  };

  const handleLogCheckIn = async (label: string) => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/profiles/${params.profileId}/check-ins`, persona.id, {
        method: "POST",
        body: JSON.stringify({ label, status: "COMPLETED" }),
      });
      await load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record check-in"
      );
    } finally {
      setBusy(false);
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
          onClick={load}
          className="rounded-lg bg-[#1b6b52] px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const hasNotesConsent = data.consents.some(
    (c) => c.scope === "ASSISTANCE_NOTES" && c.status === "GRANTED"
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-900">
          {error}
        </div>
      )}

      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{data.profile.displayName}</h1>
            <p className="text-sm text-[#55625d]">
              {data.profile.relationshipLabel} · Preferred contact:{" "}
              {data.profile.preferredContactMethod}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52]"
          >
            {editing ? "Close editor" : "Edit preferences"}
          </button>
        </div>

        {editing && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-3 pt-4 border-t border-[#f0ece3] space-y-3"
          >
            <div>
              <label className="block text-xs font-medium mb-1">
                Preferred contact method
              </label>
              <input
                type="text"
                value={preferredContactMethod}
                onChange={(e) => setPreferredContactMethod(e.target.value)}
                className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
              />
            </div>

            {hasNotesConsent && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Preferred clinic
                  </label>
                  <input
                    type="text"
                    value={preferredClinicLabel}
                    onChange={(e) => setPreferredClinicLabel(e.target.value)}
                    className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Preferred time window
                  </label>
                  <input
                    type="text"
                    value={preferredTimeWindow}
                    onChange={(e) => setPreferredTimeWindow(e.target.value)}
                    className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    Accessibility needs
                  </label>
                  <input
                    type="text"
                    value={accessibilityNeeds}
                    onChange={(e) => setAccessibilityNeeds(e.target.value)}
                    className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    Assistance notes
                  </label>
                  <textarea
                    rows={2}
                    value={assistanceNotes}
                    onChange={(e) => setAssistanceNotes(e.target.value)}
                    className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
              >
                {busy ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        )}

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
              Hidden — Assistance notes permission is not currently granted.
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
                    <span className="text-xs font-semibold">
                      {item.scope
                        .replace(/_/g, " ")
                        .toLowerCase()
                        .replace(/\b\w/g, (c) => c.toUpperCase())}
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
                  {active?.expiresAt && (
                    <p className="text-[11px] text-[#1b6b52] font-medium">
                      Time-bounded: expires{" "}
                      {new Date(active.expiresAt).toLocaleString()}
                    </p>
                  )}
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
                  <div className="shrink-0 flex gap-2">
                    <button
                      onClick={() =>
                        handleGrant(item.scope, item.purpose, 24)
                      }
                      disabled={busy}
                      className="rounded-lg border border-[#1b6b52] bg-[#f7fbf9] px-3 py-2 text-xs font-medium text-[#1b6b52] hover:bg-[#eaf4f0] disabled:opacity-60"
                    >
                      Grant 24h
                    </button>
                    <button
                      onClick={() => handleGrant(item.scope, item.purpose)}
                      disabled={busy}
                      className="rounded-lg bg-[#1b6b52] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
                    >
                      Grant
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">
              Daily Routine Check-ins
            </h2>
            <p className="text-xs text-[#55625d]">
              Non-medical daily wellness &amp; routine log gated by{" "}
              <span className="font-medium">Assistance notes</span> permission.
            </p>
          </div>
          {!checkInsHidden && (
            <div className="flex flex-wrap gap-2">
              {["Morning routine completed", "Hydration & walk check-in"].map(
                (label) => (
                  <button
                    key={label}
                    type="button"
                    disabled={busy}
                    onClick={() => handleLogCheckIn(label)}
                    className="rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52] disabled:opacity-60"
                  >
                    + {label}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {checkInsHidden ? (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3">
            Hidden — grant{" "}
            <span className="font-medium">Assistance notes</span>{" "}
            consent to view or record routine check-ins.
          </p>
        ) : checkIns.length === 0 ? (
          <p className="text-xs text-[#55625d]">
            No routine check-ins recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#f0ece3]">
            {checkIns.map((ci) => (
              <div
                key={ci.id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-medium text-[#1c2421]">{ci.label}</p>
                  <p className="text-[#55625d]">
                    Recorded by {ci.recordedByUser.displayName} ·{" "}
                    {new Date(ci.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 text-emerald-900 px-2 py-0.5 text-[10px] font-semibold">
                  {ci.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

