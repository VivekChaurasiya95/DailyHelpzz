"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Send } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { requestDetailUrl } from "@/lib/detail-links";
import { usePersona } from "@/components/AppShell";
import FamilyAccess from "@/components/FamilyAccess";

interface FamilyMemberOption {
  id: string;
  displayName: string;
  relationshipLabel: string;
}

const CATEGORIES = [
  { value: "GENERAL_ASSISTANCE", label: "Auto-detect" },
  { value: "MEDICAL_VISIT_COORDINATION", label: "Clinic Visit" },
  { value: "TRANSPORT_ASSISTANCE", label: "Transport" },
  { value: "HOUSEHOLD_HELP", label: "Household" },
] as const;

export default function NewRequestPage() {
  return (
    <FamilyAccess>
      <NewRequestPageContent />
    </FamilyAccess>
  );
}

function NewRequestPageContent() {
  const router = useRouter();
  const { persona, familyId } = usePersona();
  const [members, setMembers] = useState<FamilyMemberOption[]>([]);
  const [requesterProfileId, setRequesterProfileId] = useState("");
  const [category, setCategory] = useState<string>("GENERAL_ASSISTANCE");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramCat = params.get("category");
    const providerName = params.get("providerName");
    if (paramCat && CATEGORIES.some((c) => c.value === paramCat)) {
      setCategory(paramCat);
    }
    if (providerName && !message) {
      setMessage(`Please help arrange assistance with ${providerName}.`);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ members: FamilyMemberOption[] }>(
      `/api/families/${familyId}/members`,
      persona.id,
      { signal: controller.signal }
    )
      .then((res) => {
        setMembers(res.members);
        setRequesterProfileId((current) => {
          if (res.members.some((member) => member.id === current)) return current;
          return res.members.find((member) => member.id === persona.profileId)?.id
            ?? res.members[0]?.id ?? "";
        });
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load family members.");
        }
      });
    return () => controller.abort();
  }, [familyId, persona.id, persona.profileId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requesterProfileId) {
      setError("Choose a family member before submitting.");
      return;
    }
    if (message.trim().length < 3) {
      setError("Please describe what help is needed.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await apiFetch<{ request: { id: string } }>(
        "/api/assistance-requests",
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            familyId,
            requesterProfileId,
            category,
            originalMessage: message.trim(),
          }),
        }
      );

      let destination = requestDetailUrl(created.request.id);
      try {
        await apiFetch(
          `/api/assistance-requests/${created.request.id}/understand`,
          persona.id,
          { method: "POST", body: "{}" }
        );
      } catch {
        destination += "&planning=retry";
      }
      router.replace(destination);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit request");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-semibold">New Assistance Request</h1>
        <p className="text-sm text-[#55625d]">
          Describe the situation in plain language. DailyHelpz will prepare a
          plan using only consented family context.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-5"
      >
        <div>
          <label className="block text-sm font-medium mb-1.5">
            Who needs assistance?
          </label>
          <select
            value={requesterProfileId}
            onChange={(e) => setRequesterProfileId(e.target.value)}
            className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2.5 text-sm"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} ({m.relationshipLabel})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">
            Optional category
          </label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                type="button"
                onClick={() => setCategory(cat.value)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                  category === cat.value
                    ? "bg-[#1b6b52] text-white border-[#1b6b52]"
                    : "bg-[#faf8f5] text-[#55625d] border-[#d6cfc2] hover:border-[#1b6b52]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-sm font-medium">
              What help is needed?
            </label>
            <button
              type="button"
              onClick={() =>
                setMessage("I need help arranging a clinic visit tomorrow.")
              }
              className="text-xs font-medium text-[#1b6b52] hover:underline"
            >
              Use demo clinic request
            </button>
          </div>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g., I need help arranging a clinic visit tomorrow."
            className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1b6b52]"
          />
        </div>

        <div className="rounded-xl bg-[#f7f5f0] p-3.5 flex items-start gap-2.5 text-xs text-[#55625d]">
          <Lock className="w-4 h-4 text-[#1b6b52] shrink-0 mt-0.5" />
          <span>
            <strong>Privacy &amp; approval:</strong> Only active, consented
            preferences are used to build a plan. No family coordinator or
            provider is contacted until you explicitly approve.
          </span>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-900">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1b6b52] px-5 py-3 text-sm font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
        >
          <Send className="w-4 h-4" />
          {submitting
            ? "Understanding request & checking consent..."
            : "Submit & generate plan"}
        </button>
      </form>
    </div>
  );
}

