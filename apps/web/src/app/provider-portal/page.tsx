"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  RefreshCw,
  Save,
  Star,
  Wrench,
  XCircle,
} from "lucide-react";
import { API_BASE_URL } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

interface ProviderInsights {
  totalRequests: number;
  pendingCount: number;
  acceptedCount: number;
  completedCount: number;
  averageRating: number | null;
  reviewCount: number;
}

interface ProviderNotification {
  id: string;
  taskId: string;
  requesterName: string;
  relationshipLabel: string;
  category: string;
  summary: string;
  preferredTimeWindow: string | null;
  distanceKm: number | null;
  createdAt: string;
  isUnread: boolean;
}

interface ProviderReviewItem {
  id: string;
  authorName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

interface ProviderPortalData {
  id: string;
  name: string;
  serviceTag: string;
  phoneLabel: string;
  addressLabel: string;
  latitude: number | null;
  longitude: number | null;
  serviceArea: string | null;
  operatingHours: string | null;
  hourlyRateLabel: string | null;
  isAvailable?: boolean;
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
  const [insights, setInsights] = useState<ProviderInsights>({
    totalRequests: 0,
    pendingCount: 0,
    acceptedCount: 0,
    completedCount: 0,
    averageRating: null,
    reviewCount: 0,
  });
  const [notifications, setNotifications] = useState<ProviderNotification[]>(
    []
  );
  const [reviews, setReviews] = useState<ProviderReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [phoneLabel, setPhoneLabel] = useState("");
  const [addressLabel, setAddressLabel] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [operatingHours, setOperatingHours] = useState("");
  const [hourlyRateLabel, setHourlyRateLabel] = useState("");
  const [isAvailable, setIsAvailable] = useState(true);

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
      if (json.insights) setInsights(json.insights);
      if (Array.isArray(json.notifications)) setNotifications(json.notifications);
      if (Array.isArray(json.reviews)) setReviews(json.reviews);
      setPhoneLabel(json.provider.phoneLabel ?? "");
      setAddressLabel(json.provider.addressLabel ?? "");
      setServiceArea(json.provider.serviceArea ?? "");
      setOperatingHours(json.provider.operatingHours ?? "");
      setHourlyRateLabel(json.provider.hourlyRateLabel ?? "");
      setIsAvailable(json.provider.isAvailable ?? true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load portal");
    } finally {
      setLoading(false);
    }
  }, [providerSession]);

  useEffect(() => {
    void load();
    if (!providerSession) return;
    const timer = setInterval(() => {
      void load();
    }, 12000);
    return () => clearInterval(timer);
  }, [load, providerSession]);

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
          ...(addressLabel.trim() !== provider?.addressLabel
            ? { addressLabel: addressLabel.trim() }
            : {}),
          serviceArea: serviceArea.trim(),
          operatingHours: operatingHours.trim(),
          hourlyRateLabel: hourlyRateLabel.trim(),
          isAvailable,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error?.message ?? "Failed to update profile");
      }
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
      <section className="rounded-2xl bg-[#1b6b52] text-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-[#1b6b52] bg-white px-2.5 py-0.5 rounded-full">
            {provider.serviceTag}
          </span>
          <h1 className="text-xl font-semibold mt-2">{provider.name}</h1>
          <p className="text-xs text-emerald-100">{provider.addressLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-white/15 hover:bg-white/25 px-3 py-2 text-xs font-semibold text-white"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </section>

      {/* Performance Insights */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-4">
          <p className="text-2xl font-bold text-[#1c2421]">
            {insights.completedCount}
          </p>
          <p className="text-xs text-[#55625d] mt-1">Services Performed</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-4">
          <p className="text-2xl font-bold text-[#1c2421]">
            {insights.acceptedCount}
          </p>
          <p className="text-xs text-[#55625d] mt-1">Accepted Jobs</p>
        </div>
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-4">
          <p className="text-2xl font-bold text-[#1c2421] inline-flex items-center gap-1.5">
            {insights.averageRating != null ? insights.averageRating : "New"}
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          </p>
          <p className="text-xs text-[#55625d] mt-1">
            Rating ({insights.reviewCount} reviews)
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-4">
          <p className="text-2xl font-bold text-[#1c2421]">
            {insights.pendingCount}
          </p>
          <p className="text-xs text-[#55625d] mt-1">Pending Alerts</p>
        </div>
      </section>

      {/* In-App Notifications */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold inline-flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#1b6b52]" />
            In-App Notifications
          </h2>
          {notifications.length > 0 && (
            <span className="text-xs font-semibold bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
              {notifications.length} New
            </span>
          )}
        </div>
        {notifications.length === 0 ? (
          <p className="text-sm text-[#55625d]">
            You are all caught up. New family service requests will appear here.
          </p>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-[#cde0d8] bg-[#f4faf7] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1c2421]">
                    {n.requesterName} ({n.relationshipLabel})
                  </p>
                  <p className="text-xs text-[#1c2421]">{n.summary}</p>
                  <p className="text-xs text-[#55625d]">
                    {n.preferredTimeWindow
                      ? `Window: ${n.preferredTimeWindow}`
                      : "Flexible timing"}
                    {n.distanceKm != null ? ` · ${n.distanceKm} km away` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleRespondTask(n.taskId, "ACCEPTED")}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Accept
                  </button>
                  <button
                    onClick={() => handleRespondTask(n.taskId, "DECLINED")}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-100 px-3 py-2 text-xs font-medium text-rose-900 hover:bg-rose-200"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ratings & Family Reviews */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold inline-flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
            Ratings &amp; Family Reviews
          </h2>
          <span className="text-xs text-[#55625d]">
            {insights.averageRating != null
              ? `${insights.averageRating} / 5 (${insights.reviewCount})`
              : "No ratings yet"}
          </span>
        </div>
        {reviews.length === 0 ? (
          <p className="text-sm text-[#55625d]">
            Completed bookings rated by families will appear here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {reviews.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-[#e4dfd5] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1c2421]">
                    {r.authorName}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          star <= r.rating
                            ? "text-amber-500 fill-amber-500"
                            : "text-[#d6cfc2]"
                        }`}
                      />
                    ))}
                  </span>
                </div>
                {r.comment && (
                  <p className="text-xs text-[#55625d]">{r.comment}</p>
                )}
                <p className="text-[11px] text-[#8a948f]">
                  {new Date(r.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Profile & Contact */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-4">
        <h2 className="text-base font-semibold">Provider Profile &amp; Contact</h2>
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
              Service Address
            </label>
            <input
              type="text"
              value={addressLabel}
              onChange={(e) => setAddressLabel(e.target.value)}
              placeholder="Landmark, city, state"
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
          <div className="sm:col-span-2">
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
          <div className="sm:col-span-2 flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#1A1917]">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
              />
              Available for new family requests
            </label>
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

      {/* All Bookings */}
      <section className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
        <h2 className="text-base font-semibold">
          All Family Bookings ({provider.tasks.length})
        </h2>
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
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 bg-emerald-100 px-3 py-1 rounded-full shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Accepted &amp; Connected
                  </span>
                ) : t.providerStatus === "DECLINED" ? (
                  <span className="text-xs text-[#8a948f] shrink-0">
                    Declined (re-routed)
                  </span>
                ) : (
                  <div className="flex items-center gap-2 shrink-0">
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
