"use client";

import { useState } from "react";
import { PhoneCall, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { usePersona } from "@/components/AppShell";
import FamilyAccess from "@/components/FamilyAccess";

interface SimulationResult {
  isDemoSimulation: boolean;
  guidance: string;
  locationShared: boolean;
  simulatedContactsNotified: Array<{
    id: string;
    displayName: string;
    relationshipLabel: string;
    emergencyContactPhone: string | null;
  }>;
  timestamp: string;
}

export default function EmergencyDemoPage() {
  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="rounded-2xl bg-amber-50 border border-amber-300 p-5 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-900 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="inline-block text-[11px] font-semibold uppercase tracking-wide bg-amber-200 text-amber-950 px-2 py-0.5 rounded">
            Demo simulation only (404Error module)
          </span>
          <h1 className="text-lg font-semibold text-amber-950">
            Urgent-Concern Escalation Preview
          </h1>
          <p className="text-xs text-amber-900">
            This prototype does not place real emergency calls or dispatch
            responders. In immediate danger, always contact local emergency
            services (911 / 112) directly.
          </p>
        </div>
      </div>
      <FamilyAccess>
        <EmergencyDemoControls />
      </FamilyAccess>
    </div>
  );
}

function EmergencyDemoControls() {
  const { persona, familyId } = usePersona();
  const [situationSummary, setSituationSummary] = useState(
    "Meera reported feeling dizzy and asked for family check-in."
  );
  const [confirmed, setConfirmed] = useState(false);
  const [includeLocation, setIncludeLocation] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<SimulationResult>(
        "/api/emergency-simulation",
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            familyId,
            requesterProfileId: persona.profileId || "prof_meera",
            situationSummary,
            confirmedContactShare: confirmed,
            includeLocationIfConsented: includeLocation,
          }),
        }
      );
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={runSimulation}
        className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-4"
      >
        <div>
          <label className="block text-sm font-medium mb-1">
            Situation summary
          </label>
          <textarea
            rows={3}
            value={situationSummary}
            onChange={(e) => setSituationSummary(e.target.value)}
            className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#1c2421]">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            I confirm I want to run the{" "}
            <strong>simulated family contact alert</strong> and log this event.
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-xs text-[#55625d]">
          <input
            type="checkbox"
            checked={includeLocation}
            onChange={(e) => setIncludeLocation(e.target.checked)}
            className="mt-0.5"
          />
          <span>
            Include approximate location only if{" "}
            <span className="font-medium">Location sharing</span> permission is
            granted.
          </span>
        </label>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-amber-900 disabled:opacity-60"
        >
          <PhoneCall className="w-4 h-4" />
          {busy ? "Running simulation..." : "Run controlled escalation demo"}
        </button>
      </form>

      {result && (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-3">
          <h2 className="font-semibold text-sm">Simulation Output</h2>
          <p className="text-xs text-[#55625d]">{result.guidance}</p>
          <p className="text-xs">
            Location shared:{" "}
            <strong>
              {result.locationShared
                ? "Yes (consented)"
                : "No (not consented or not requested)"}
            </strong>
          </p>
          <div className="space-y-1.5">
            <p className="text-xs font-medium">
              Configured emergency contacts (simulated):
            </p>
            {result.simulatedContactsNotified.map((c) => (
              <div
                key={c.id}
                className="text-xs bg-[#f7f5f0] rounded-lg px-3 py-2 flex justify-between"
              >
                <span>
                  {c.displayName} ({c.relationshipLabel})
                </span>
                <span className="font-mono">{c.emergencyContactPhone}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

