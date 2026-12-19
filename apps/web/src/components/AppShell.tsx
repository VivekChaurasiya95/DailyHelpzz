"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Compass,
  HeartHandshake,
  Home,
  LogIn,
  ShieldAlert,
  Users,
  ClipboardList,
  Wrench,
} from "lucide-react";
import {
  apiFetch,
  DEFAULT_FAMILY_ID,
  DEMO_PERSONAS,
  type DemoPersona,
  type ProviderSession,
} from "@/lib/api";

interface PersonaContextValue {
  persona: DemoPersona;
  familyId: string;
  providerSession: ProviderSession | null;
  setPersonaId: (id: string) => void;
  loginAsUser: (user: DemoPersona, familyId?: string | null) => void;
  loginAsProvider: (provider: ProviderSession) => void;
  clearCustomAuth: () => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: DEMO_PERSONAS[0],
  familyId: DEFAULT_FAMILY_ID,
  providerSession: null,
  setPersonaId: () => {},
  loginAsUser: () => {},
  loginAsProvider: () => {},
  clearCustomAuth: () => {},
});

export function usePersona() {
  return useContext(PersonaContext);
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/requests", label: "Requests", icon: ClipboardList },
  { href: "/providers", label: "Providers", icon: Compass },
  { href: "/family", label: "Family", icon: Users },
  { href: "/activity", label: "Activity", icon: Activity },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [personaId, setPersonaIdState] = useState<string>(DEMO_PERSONAS[0].id);
  const [customUser, setCustomUser] = useState<DemoPersona | null>(null);
  const [familyId, setFamilyId] = useState<string>(DEFAULT_FAMILY_ID);
  const [providerSession, setProviderSession] =
    useState<ProviderSession | null>(null);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("dailyhelpz_auth");
      if (saved) {
        const parsed = JSON.parse(saved) as {
          customUser?: DemoPersona | null;
          familyId?: string;
          providerSession?: ProviderSession | null;
        };
        if (parsed.customUser) setCustomUser(parsed.customUser);
        if (parsed.familyId) setFamilyId(parsed.familyId);
        if (parsed.providerSession) setProviderSession(parsed.providerSession);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const persona =
    customUser ??
    DEMO_PERSONAS.find((p) => p.id === personaId) ??
    DEMO_PERSONAS[0];

  const persistAuth = (next: {
    customUser: DemoPersona | null;
    familyId: string;
    providerSession: ProviderSession | null;
  }) => {
    try {
      window.localStorage.setItem("dailyhelpz_auth", JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const setPersonaId = (id: string) => {
    setCustomUser(null);
    setProviderSession(null);
    setFamilyId(DEFAULT_FAMILY_ID);
    setPersonaIdState(id);
    persistAuth({
      customUser: null,
      familyId: DEFAULT_FAMILY_ID,
      providerSession: null,
    });
  };

  const loginAsUser = (user: DemoPersona, newFamilyId?: string | null) => {
    const nextFamily = newFamilyId ?? DEFAULT_FAMILY_ID;
    setProviderSession(null);
    setCustomUser(user);
    setFamilyId(nextFamily);
    persistAuth({
      customUser: user,
      familyId: nextFamily,
      providerSession: null,
    });
  };

  const loginAsProvider = (provider: ProviderSession) => {
    setProviderSession(provider);
    persistAuth({
      customUser,
      familyId,
      providerSession: provider,
    });
  };

  const clearCustomAuth = () => {
    setCustomUser(null);
    setProviderSession(null);
    setFamilyId(DEFAULT_FAMILY_ID);
    setPersonaIdState(DEMO_PERSONAS[0].id);
    persistAuth({
      customUser: null,
      familyId: DEFAULT_FAMILY_ID,
      providerSession: null,
    });
  };

  useEffect(() => {
    let active = true;
    apiFetch<{ requests: Array<{ status: string }> }>(
      `/api/families/${familyId}`,
      persona.id
    )
      .then((res) => {
        if (!active) return;
        setPendingCount(
          res.requests.filter((r) => r.status === "AWAITING_APPROVAL").length
        );
      })
      .catch(() => {
        if (active) setPendingCount(0);
      });
    return () => {
      active = false;
    };
  }, [persona.id, familyId, pathname]);

  return (
    <PersonaContext.Provider
      value={{
        persona,
        familyId,
        providerSession,
        setPersonaId,
        loginAsUser,
        loginAsProvider,
        clearCustomAuth,
      }}
    >
      <div className="min-h-screen flex flex-col bg-[#f7f5f0] text-[#1c2421]">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#e4dfd5]">
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1b6b52] text-white flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <Link
                  href="/"
                  className="font-semibold text-base tracking-tight text-[#1c2421]"
                >
                  DailyHelpz
                </Link>
                <p className="text-xs text-[#55625d]">
                  Family Care Coordinator · Demo
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!customUser && !providerSession && (
                <label className="flex items-center gap-2 text-xs text-[#55625d]">
                  <span className="hidden sm:inline">Acting as:</span>
                  <select
                    aria-label="Acting as family member"
                    value={persona.id}
                    onChange={(e) => setPersonaId(e.target.value)}
                    className="rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-2.5 py-1.5 text-sm font-medium text-[#1c2421] focus:outline-none focus:ring-2 focus:ring-[#1b6b52]"
                  >
                    {DEMO_PERSONAS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {p.roleLabel}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {providerSession && (
                <Link
                  href="/provider-portal"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6ebe2] bg-[#eaf4f0] px-2.5 py-1.5 text-xs font-medium text-[#1b6b52]"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{providerSession.name}</span>
                </Link>
              )}

              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6cfc2] bg-[#faf8f5] px-2.5 py-1.5 text-xs font-medium text-[#1c2421] hover:border-[#1b6b52]"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{customUser || providerSession ? "Account" : "Sign in"}</span>
              </Link>

              <Link
                href="/emergency-demo"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 transition-colors"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Urgent Demo</span>
              </Link>
            </div>
          </div>

          {/* Desktop / Tablet Nav */}
          <nav className="hidden sm:block border-t border-[#efeae1] bg-[#fcfbf8]">
            <div className="max-w-5xl mx-auto px-4 flex gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                      active
                        ? "border-[#1b6b52] text-[#1b6b52]"
                        : "border-transparent text-[#55625d] hover:text-[#1c2421]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                    {item.href === "/requests" && pendingCount > 0 && (
                      <span className="ml-1 rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-semibold">
                        {pendingCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 pb-24 sm:pb-10">
          {children}
        </main>

        {/* Mobile Bottom Nav */}
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#e4dfd5] flex justify-around py-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 px-3 py-1 text-xs font-medium ${
                  active ? "text-[#1b6b52]" : "text-[#55625d]"
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </PersonaContext.Provider>
  );
}

