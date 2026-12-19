"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Users, Wrench } from "lucide-react";
import { apiFetch, DEFAULT_FAMILY_ID } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

const SERVICE_OPTIONS = [
  { category: "MEDICAL_VISIT_COORDINATION", tag: "Medical & Clinic" },
  { category: "TRANSPORT_ASSISTANCE", tag: "Transport & Rides" },
  { category: "HOUSEHOLD_HELP", tag: "Household & Repairs" },
  { category: "URGENT_CONCERN", tag: "Urgent & Emergency" },
] as const;

export default function AuthPage() {
  const router = useRouter();
  const { persona, providerSession, loginAsUser, loginAsProvider, clearCustomAuth } =
    usePersona();

  const [role, setRole] = useState<"FAMILY_USER" | "SERVICE_PROVIDER">(
    "FAMILY_USER"
  );
  const [mode, setMode] = useState<"LOGIN" | "SIGNUP">("LOGIN");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [displayName, setDisplayName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [relationshipLabel, setRelationshipLabel] = useState("Family Owner");

  const [providerName, setProviderName] = useState("");
  const [phoneLabel, setPhoneLabel] = useState("");
  const [serviceIdx, setServiceIdx] = useState(0);
  const [addressLabel, setAddressLabel] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);

    try {
      if (role === "FAMILY_USER") {
        if (mode === "SIGNUP") {
          const res = await apiFetch<{
            user: { id: string; displayName: string; email: string };
            family: { id: string; name: string } | null;
            profileId: string | null;
          }>("/api/auth/user/signup", persona.id, {
            method: "POST",
            body: JSON.stringify({
              displayName: displayName.trim(),
              email: email.trim(),
              password,
              familyName: familyName.trim() || undefined,
              relationshipLabel: relationshipLabel.trim() || undefined,
            }),
          });
          loginAsUser(
            {
              id: res.user.id,
              name: res.user.displayName,
              roleLabel: relationshipLabel.trim() || "Family Member",
              profileId: res.profileId ?? "",
            },
            res.family?.id ?? DEFAULT_FAMILY_ID
          );
        } else {
          const res = await apiFetch<{
            user: { id: string; displayName: string; email: string };
            family: { id: string; name: string } | null;
            profileId: string | null;
          }>("/api/auth/user/login", persona.id, {
            method: "POST",
            body: JSON.stringify({ email: email.trim(), password }),
          });
          loginAsUser(
            {
              id: res.user.id,
              name: res.user.displayName,
              roleLabel: res.family ? `${res.family.name}` : "Family Member",
              profileId: res.profileId ?? "",
            },
            res.family?.id ?? DEFAULT_FAMILY_ID
          );
        }
        router.push("/");
      } else {
        const svc = SERVICE_OPTIONS[serviceIdx];
        if (mode === "SIGNUP") {
          const res = await apiFetch<{
            provider: {
              id: string;
              name: string;
              serviceTag: string;
              phoneLabel: string;
            };
          }>("/api/auth/provider/signup", persona.id, {
            method: "POST",
            body: JSON.stringify({
              name: providerName.trim(),
              email: email.trim(),
              password,
              phoneLabel: phoneLabel.trim(),
              category: svc.category,
              serviceTag: svc.tag,
              addressLabel: addressLabel.trim(),
            }),
          });
          loginAsProvider(res.provider);
        } else {
          const res = await apiFetch<{
            provider: {
              id: string;
              name: string;
              serviceTag: string;
              phoneLabel: string;
            };
          }>("/api/auth/provider/login", persona.id, {
            method: "POST",
            body: JSON.stringify({ email: email.trim(), password }),
          });
          loginAsProvider(res.provider);
        }
        router.push("/provider-portal");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Sign in or Create Account</h1>
        <p className="text-sm text-[#55625d]">
          Use a real Family Member or Service Provider account backed by the
          DailyHelpz API.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-[#e4dfd5] p-6 space-y-5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setRole("FAMILY_USER")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
              role === "FAMILY_USER"
                ? "bg-[#1b6b52] text-white border-[#1b6b52]"
                : "bg-[#faf8f5] text-[#55625d] border-[#d6cfc2]"
            }`}
          >
            <Users className="w-4 h-4" />
            Family Member
          </button>
          <button
            type="button"
            onClick={() => setRole("SERVICE_PROVIDER")}
            className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
              role === "SERVICE_PROVIDER"
                ? "bg-[#1b6b52] text-white border-[#1b6b52]"
                : "bg-[#faf8f5] text-[#55625d] border-[#d6cfc2]"
            }`}
          >
            <Wrench className="w-4 h-4" />
            Service Provider
          </button>
        </div>

        <div className="flex gap-4 border-b border-[#f0ece3] text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("LOGIN")}
            className={`pb-2 border-b-2 ${
              mode === "LOGIN"
                ? "border-[#1b6b52] text-[#1b6b52]"
                : "border-transparent text-[#55625d]"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("SIGNUP")}
            className={`pb-2 border-b-2 ${
              mode === "SIGNUP"
                ? "border-[#1b6b52] text-[#1b6b52]"
                : "border-transparent text-[#55625d]"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "SIGNUP" && role === "FAMILY_USER" && (
            <>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Ananya Verma"
                  className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    New family space name
                  </label>
                  <input
                    type="text"
                    value={familyName}
                    onChange={(e) => setFamilyName(e.target.value)}
                    placeholder="e.g. Verma Family"
                    className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Relationship role
                  </label>
                  <input
                    type="text"
                    value={relationshipLabel}
                    onChange={(e) => setRelationshipLabel(e.target.value)}
                    className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </>
          )}

          {mode === "SIGNUP" && role === "SERVICE_PROVIDER" && (
            <>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Business / provider name
                </label>
                <input
                  type="text"
                  required
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="e.g. CareFirst Clinic"
                  className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Phone number
                  </label>
                  <input
                    type="text"
                    required
                    value={phoneLabel}
                    onChange={(e) => setPhoneLabel(e.target.value)}
                    placeholder="+91-9876543210"
                    className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Service category
                  </label>
                  <select
                    value={serviceIdx}
                    onChange={(e) => setServiceIdx(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                  >
                    {SERVICE_OPTIONS.map((opt, idx) => (
                      <option key={opt.category} value={idx}>
                        {opt.tag}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Address
                </label>
                <input
                  type="text"
                  required
                  value={addressLabel}
                  onChange={(e) => setAddressLabel(e.target.value)}
                  placeholder="Street, neighborhood"
                  className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-[#d6cfc2] bg-[#faf8f5] px-3 py-2 text-sm"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-[#1b6b52] py-2.5 text-sm font-medium text-white hover:bg-[#14533f] disabled:opacity-60"
          >
            {busy
              ? "Please wait..."
              : mode === "LOGIN"
              ? "Sign in"
              : "Create account"}
          </button>
        </form>

        {providerSession && (
          <button
            type="button"
            onClick={() => {
              clearCustomAuth();
              router.push("/");
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6cfc2] py-2 text-xs font-medium text-[#55625d] hover:text-[#1c2421]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out of {providerSession.name}
          </button>
        )}
      </div>
    </div>
  );
}

