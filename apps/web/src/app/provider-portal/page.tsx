"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Save, Wrench, XCircle } from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

interface ProviderPortalData {
  id: string;
  name: string;
  serviceTag: string;
  phoneLabel: string;
  addressLabel: string;
  serviceArea: string | null;
  operatingHours: string | null;
  hourlyRateLabel: string | null;
  tasks: Array<{
    id: string;
    status: string;
    providerStatus?: string | null;
    initialTemplate?: string | null;
    providerDistanceKm?: number | null;
    preferredTimeWindow: string | null;
    smsConfirmedAt: string | null;
    request: {
      originalMessage?: string;
      normalizedSummary: string | null;
      requesterProfile: { displayName: string; relationshipLabel: string };
    };
  }>;
}

export default function ProviderPortalPage() {
  const { providerSession } = usePersona();
  const [provider, setProvider] = useState<ProviderPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [phoneLabel, setPhoneLabel] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [operatingHours, setOperatingHours] = useState("");
  const [hourlyRateLabel, setHourlyRateLabel] = useState("");

  const load = useCallback(async () => {
    if (!providerSession) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/provider-portal/me`, {
        headers: {
          "x-provider-id": providerSession.id,
          ...(providerSession.token
            ? { Authorization: `Bearer ${providerSession.token}` }
            : {}),
        },
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Failed to load portal");
      }
      setProvider(json.provider);
      setPhoneLabel(json.provider.phoneLabel ?? "");
      setServiceArea(json.provider.serviceArea ?? "");
      setOperatingHours(json.provider.operatingHours ?? "");
      setHourlyRateLabel(json.provider.hourlyRateLabel ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load portal");
    } finally {
      setLoading(false);
    }
  }, [providerSession]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!providerSession) return;
    setSaving(true);
    setMsg(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/provider-portal/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-provider-id": providerSession.id,
          ...(providerSession.token
            ? { Authorization: `Bearer ${providerSession.token}` }
            : {}),
        },
        body: JSON.stringify({
          phoneLabel: phoneLabel.trim(),
          serviceArea: serviceArea.trim(),
          operatingHours: operatingHours.trim(),
          hourlyRateLabel: hourlyRateLabel.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to update profile");
      setMsg("Provider profile updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const handleRespondTask = async (
    taskId: string,
    decision: "ACCEPTED" | "DECLINED"
  ) => {
    if (!providerSession) return;
    const res = await fetch(
      `${API_BASE_URL}/api/provider-portal/tasks/${taskId}/respond`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-provider-id": providerSession.id,
          ...(providerSession.token
            ? { Authorization: `Bearer ${providerSession.token}` }
            : {}),
        },
        body: JSON.stringify({ decision }),
      }
    );
    const data = await res.json().catch(() => ({}));
    if (decision === "DECLINED") {
      setMsg(
        data?.fallbackProvider
          ? `Declined. Re-routed automatically to ${data.fallbackProvider.name}.`
          : "Declined. Marked for family review."
      );
    } else {
      setMsg("Accepted & connected with the family.");
    }
    await load();
  };

  if (!providerSession) {
    return (
      <div className="max-w-md mx-auto rounded-2xl bg-white border border-[#e4dfd5] p-6 text-center space-y-3">
        <Wrench className="w-6 h-6 text-[#1C1B19] mx-auto" />
        <h1 className="text-lg font-semibold">Service Provider Portal</h1>
        <p className="text-sm text-[#57554F]">
          Sign in as a Service Provider to accept incoming family requests and
          manage availability.
        </p>
        <Link
          href="/auth"
          className="inline-block rounded-xl bg-[#1C1B19] px-4 py-2 text-sm font-medium text-[#FAF9F6]"
        >
          Sign in as Provider
        </Link>
      </div>
    );
  }

  if (loading || !provider) {
    return (
      <div className="h-48 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-4">
        <div>
          <span className="text-xs font-semibold text-[#1b6b52] bg-[#eaf4f0] px-2.5 py-0.5 rounded-full">
            {provider.serviceTag}
          </span>
          <h1 className="text-xl font-semibold mt-2">{provider.name}</h1>
          <p className="text-xs text-[#55625d]">{provider.addressLabel}</p>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Phone</label>
            <input
              type="text"
              value={phoneLabel}
              onChange={(e) => setPhoneLabel(e.target.value)}
              className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Operating hours
            </label>
            <input
              type="text"
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
              className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Service area
            </label>
            <input
              type="text"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Standard fee
            </label>
            <input
              type="text"
              value={hourlyRateLabel}
              onChange={(e) => setHourlyRateLabel(e.target.value)}
              className="w-full rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1B19] px-4 py-2 text-xs font-medium text-[#FAF9F6]"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save details"}
            </button>
            {msg && <span className="text-xs text-[#26523D]">{msg}</span>}
            {error && <span className="text-xs text-rose-800">{error}</span>}
          </div>
        </form>
      </section>

      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
        <h2 className="text-base font-semibold">Incoming Service Requests</h2>
        {provider.tasks.length === 0 ? (
          <p className="text-sm text-[#55625d]">
            No family requests assigned to you yet.
          </p>
        ) : (
          <div className="space-y-3">
            {provider.tasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-[#e4dfd5] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    {t.request.normalizedSummary ?? t.request.originalMessage}
                  </p>
                  <p className="text-xs text-[#55625d]">
                    For {t.request.requesterProfile.displayName} (
                    {t.request.requesterProfile.relationshipLabel})
                    {t.preferredTimeWindow ? ` · ${t.preferredTimeWindow}` : ""}
                    {t.providerDistanceKm != null
                      ? ` · ${t.providerDistanceKm} km away`
                      : ""}
                  </p>
                  {t.initialTemplate && (
                    <p className="text-xs bg-[#faf8f5] border border-[#e4dfd5] rounded-lg p-2 text-[#55625d]">
                      {t.initialTemplate}
                    </p>
                  )}
                </div>
                {t.smsConfirmedAt || t.providerStatus === "ACCEPTED" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 bg-emerald-100 px-3 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Accepted &amp; Connected
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRespondTask(t.id, "ACCEPTED")}
                      className="rounded-xl bg-[#1C1B19] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#121110]"
                    >
                      Accept &amp; Connect
                    </button>
                    <button
                      onClick={() => handleRespondTask(t.id, "DECLINED")}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-100 px-3 py-2 text-xs font-medium text-rose-900 hover:bg-rose-200"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

