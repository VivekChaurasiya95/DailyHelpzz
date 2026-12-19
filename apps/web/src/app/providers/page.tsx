"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Compass, MapPin, Phone, Search } from "lucide-react";
import { apiFetch, DEFAULT_FAMILY_ID } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import OlaMap from "@/components/OlaMap";

interface Provider {
  id: string;
  name: string;
  category: string;
  addressLabel: string;
  phoneLabel: string;
  latitude: number | null;
  longitude: number | null;
  isDemoData: boolean;
  availabilityLabel: string;
}

const CATEGORY_FILTERS = [
  { label: "All partners", value: "" },
  { label: "Clinics", value: "MEDICAL_VISIT_COORDINATION" },
  { label: "Transport", value: "TRANSPORT_ASSISTANCE" },
];

export default function ProvidersPage() {
  const { persona } = usePersona();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (search.trim()) params.set("q", search.trim());
      const qs = params.toString() ? `?${params.toString()}` : "";
      const res = await apiFetch<{ providers: Provider[] }>(
        `/api/families/${DEFAULT_FAMILY_ID}/providers${qs}`,
        persona.id
      );
      setProviders(res.providers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load providers");
    } finally {
      setLoading(false);
    }
  }, [persona.id, category, search]);

  useEffect(() => {
    void loadProviders();
  }, [loadProviders]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full">
            <Compass className="w-3 h-3" />
            Local Discovery · Demo data
          </span>
          <h1 className="text-xl font-semibold mt-1.5">
            Community Clinics &amp; Mobility Partners
          </h1>
          <p className="text-sm text-[#55625d]">
            Browse seeded local partners and start a consent-first coordination
            request.
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#55625d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clinics, streets, or transport partners..."
            className="w-full rounded-xl border border-[#d6cfc2] bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="flex gap-2">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategory(cat.value)}
              className={`rounded-xl px-3.5 py-2 text-xs font-medium border transition-colors ${
                category === cat.value
                  ? "bg-[#1b6b52] text-white border-[#1b6b52]"
                  : "bg-white text-[#55625d] border-[#d6cfc2] hover:border-[#1b6b52]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {!loading && !error && providers.length > 0 && <OlaMap places={providers} />}

      {loading ? (
        <div className="h-40 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : error ? (
        <div className="rounded-2xl bg-white border border-rose-200 p-6 space-y-2">
          <p className="text-sm font-medium text-rose-900">{error}</p>
          <button
            onClick={loadProviders}
            className="rounded-lg bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      ) : providers.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-6 text-center text-sm text-[#55625d]">
          No sample providers matched your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-white border border-[#e4dfd5] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-[#1c2421]">{p.name}</h2>
                  <span className="shrink-0 text-[10px] font-medium bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                    Demo data
                  </span>
                </div>
                <p className="text-xs text-[#1b6b52] font-medium">
                  {p.availabilityLabel}
                </p>
                <p className="text-xs text-[#55625d] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {p.addressLabel}
                </p>
                <p className="text-xs text-[#55625d] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  {p.phoneLabel}
                </p>
                {p.latitude != null && p.longitude != null && (
                  <p className="text-[11px] font-mono text-[#55625d]">
                    Sample coords: {p.latitude.toFixed(4)},{" "}
                    {p.longitude.toFixed(4)}
                  </p>
                )}
              </div>

              <Link
                href={`/requests/new?category=${encodeURIComponent(
                  p.category
                )}&providerName=${encodeURIComponent(p.name)}`}
                className="inline-flex items-center justify-center rounded-xl bg-[#f7fbf9] border border-[#d6ebe2] px-4 py-2 text-xs font-medium text-[#1b6b52] hover:bg-[#eaf4f0]"
              >
                Start coordination request →
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

