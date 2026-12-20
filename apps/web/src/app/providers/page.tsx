"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Compass,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  RefreshCw,
  Search,
} from "lucide-react";
import { geocodeLocationText, isLegacyDelhiFallback } from "@dailyhelpz/shared";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import OlaMap from "@/components/OlaMap";

interface Provider {
  id: string;
  name: string;
  category: string;
  serviceTag?: string;
  addressLabel: string;
  phoneLabel: string;
  latitude: number | null;
  longitude: number | null;
  isDemoData: boolean;
  availabilityLabel: string;
  distanceKm?: number | null;
}

interface UserLocation {
  lat: number;
  lng: number;
  source: "browser-geolocation" | "entered-location";
  label?: string;
}

const CATEGORY_FILTERS = [
  { label: "All partners", value: "" },
  { label: "Clinics", value: "MEDICAL_VISIT_COORDINATION" },
  { label: "Transport", value: "TRANSPORT_ASSISTANCE" },
  { label: "Household", value: "HOUSEHOLD_HELP" },
];

export default function ProvidersPage() {
  const { persona, familyId } = usePersona();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [coords, setCoords] = useState<UserLocation | null>(null);
  const [locationInput, setLocationInput] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [routeTarget, setRouteTarget] = useState<{
    lat: number;
    lng: number;
    name?: string;
  } | null>(null);

  const resolveProviderLocations = useCallback(async (items: Provider[]) => {
    const olaKey = process.env.NEXT_PUBLIC_OLA_MAPS_API_KEY;
    return Promise.all(
      items.map(async (p) => {
        if (
          p.addressLabel &&
          (p.latitude == null ||
            p.longitude == null ||
            isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel))
        ) {
          const geo = await geocodeLocationText(p.addressLabel, olaKey);
          if (geo) {
            return { ...p, latitude: geo.lat, longitude: geo.lng };
          }
        }
        return p;
      })
    );
  }, []);

  const loadProvidersForCoords = useCallback(
    async (targetCoords: UserLocation | null) => {
      setLoading(true);
      setError(null);
      try {
        let items: Provider[] = [];
        if (targetCoords) {
          const res = await apiFetch<{ providers: Provider[] }>(
            `/api/providers/nearby?lat=${targetCoords.lat}&lng=${targetCoords.lng}`,
            persona.id
          );
          items = res.providers;
        } else {
          const params = new URLSearchParams();
          if (category) params.set("category", category);
          if (search.trim()) params.set("q", search.trim());
          const qs = params.toString() ? `?${params.toString()}` : "";
          const res = await apiFetch<{ providers: Provider[] }>(
            `/api/families/${familyId}/providers${qs}`,
            persona.id
          );
          items = res.providers;
        }

        const filtered = items.filter((p) => {
          if (category && p.category !== category) return false;
          if (search.trim()) {
            const q = search.trim().toLowerCase();
            return (
              p.name.toLowerCase().includes(q) ||
              p.addressLabel.toLowerCase().includes(q) ||
              (p.serviceTag ?? "").toLowerCase().includes(q)
            );
          }
          return true;
        });

        setProviders(await resolveProviderLocations(filtered));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load providers"
        );
      } finally {
        setLoading(false);
      }
    },
    [persona.id, familyId, category, search, resolveProviderLocations]
  );

  const detectBrowserGps = useCallback(async () => {
    setStatusMsg(null);
    setRouteTarget(null);
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      const gps = await new Promise<UserLocation | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              source: "browser-geolocation",
            }),
          () => resolve(null),
          { timeout: 4000 }
        );
      });
      if (gps) {
        setCoords(gps);
        await loadProvidersForCoords(gps);
        return;
      }
    }
    await loadProvidersForCoords(coords);
  }, [coords, loadProvidersForCoords]);

  useEffect(() => {
    void loadProvidersForCoords(coords);
  }, [loadProvidersForCoords, coords]);

  const handleMarkLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = locationInput.trim();
    if (query.length < 2) {
      setStatusMsg("Please enter an area, address, or city to mark.");
      return;
    }
    setGeocoding(true);
    setStatusMsg(null);
    setRouteTarget(null);
    try {
      const found = await geocodeLocationText(
        query,
        process.env.NEXT_PUBLIC_OLA_MAPS_API_KEY
      );
      if (!found) {
        setStatusMsg("Could not locate that address. Try adding city or area.");
        return;
      }
      const next: UserLocation = {
        lat: found.lat,
        lng: found.lng,
        source: "entered-location",
        label: found.formattedAddress ?? query,
      };
      setCoords(next);
      setStatusMsg(`Marked location: ${found.formattedAddress ?? query}`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Failed to mark location."
      );
    } finally {
      setGeocoding(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide bg-emerald-50 text-[#1b6b52] px-2.5 py-0.5 rounded-full">
            <Compass className="w-3 h-3" />
            Nearby Services &amp; Live Ola Maps
          </span>
          <h1 className="text-xl font-semibold mt-1.5">
            Local Service Providers &amp; Map
          </h1>
          <p className="text-sm text-[#55625d]">
            Mark your location, inspect providers on the map, view routes in-app,
            or reach out via SMS and call.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void detectBrowserGps()}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-[#d6cfc2] bg-white px-3.5 py-2 text-xs font-medium text-[#1b6b52] hover:border-[#1b6b52]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Use GPS Location
        </button>
      </div>

      {/* Enter Location Bar */}
      <form
        onSubmit={handleMarkLocation}
        className="rounded-2xl bg-[#f4f7f5] border border-[#d6ebe2] p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1b6b52]">
            <MapPin className="w-4 h-4 shrink-0" />
            <span>
              {coords?.label
                ? coords.label
                : coords
                  ? `GPS: ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`
                  : "Enter a location or click Use GPS Location"}
            </span>
          </div>
          {coords && (
            <span className="text-[11px] text-[#55625d]">
              {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={locationInput}
            onChange={(e) => setLocationInput(e.target.value)}
            placeholder="Enter area, address, or city to mark on map..."
            className="flex-1 rounded-xl border border-[#d6cfc2] bg-white px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={geocoding}
            className="rounded-xl bg-[#1b6b52] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {geocoding ? "Marking..." : "Mark"}
          </button>
        </div>
        {statusMsg && (
          <p className="text-xs font-medium text-[#1b6b52]">{statusMsg}</p>
        )}
      </form>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#55625d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search providers, streets, or services..."
            className="w-full rounded-xl border border-[#d6cfc2] bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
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

      {!loading && !error && (providers.length > 0 || coords) && (
        <OlaMap
          title="Nearby Services Map"
          places={providers}
          location={coords}
          routeTo={routeTarget}
          expanded={mapExpanded}
          onExpandedChange={(next) => {
            setMapExpanded(next);
            if (!next) setRouteTarget(null);
          }}
        />
      )}

      {loading ? (
        <div className="h-40 rounded-2xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : error ? (
        <div className="rounded-2xl bg-white border border-rose-200 p-6 space-y-2">
          <p className="text-sm font-medium text-rose-900">{error}</p>
          <button
            onClick={() => void loadProvidersForCoords(coords)}
            className="rounded-lg bg-[#1b6b52] px-4 py-2 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      ) : providers.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-6 text-center text-sm text-[#55625d]">
          No service providers matched your filter.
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
                  <span className="shrink-0 text-[10px] font-medium bg-emerald-50 text-[#1b6b52] px-2 py-0.5 rounded">
                    {p.serviceTag ?? "Service Provider"}
                  </span>
                </div>
                <p className="text-xs text-[#1b6b52] font-medium">
                  {p.availabilityLabel}
                  {p.distanceKm != null ? ` · ${p.distanceKm} km away` : ""}
                </p>
                <p className="text-xs text-[#55625d] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {p.addressLabel}
                </p>
                <p className="text-xs text-[#55625d] flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  {p.phoneLabel}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`sms:${p.phoneLabel.replace(/[^\d+]/g, "")}?body=${encodeURIComponent(
                    `DailyHelpz (${persona.name}): Requesting assistance from ${p.name}. Please confirm availability.`
                  )}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#d6cfc2] px-3 py-2 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52]"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  SMS
                </a>
                <a
                  href={`tel:${p.phoneLabel.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#d6cfc2] px-3 py-2 text-xs font-medium text-[#1b6b52] hover:border-[#1b6b52]"
                >
                  <Phone className="w-3.5 h-3.5" />
                  Call
                </a>
                {p.latitude != null && p.longitude != null && (
                  <button
                    type="button"
                    onClick={() => {
                      setRouteTarget({
                        lat: p.latitude!,
                        lng: p.longitude!,
                        name: p.name,
                      });
                      setMapExpanded(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#1b6b52] px-3 py-2 text-xs font-medium text-white hover:opacity-90"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    View Route
                  </button>
                )}
                <Link
                  href={`/requests/new?category=${encodeURIComponent(
                    p.category
                  )}&providerName=${encodeURIComponent(p.name)}`}
                  className="inline-flex items-center justify-center rounded-xl bg-[#f7fbf9] border border-[#d6ebe2] px-3 py-2 text-xs font-medium text-[#1b6b52] hover:bg-[#eaf4f0]"
                >
                  Book →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
