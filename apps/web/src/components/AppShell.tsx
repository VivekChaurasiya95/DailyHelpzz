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
  setWebAuthToken,
  type DemoPersona,
  type ProviderSession,
} from "@/lib/api";

interface PersonaContextValue {
  persona: DemoPersona;
  familyId: string;
  providerSession: ProviderSession | null;
  setPersonaId: (id: string) => void;
  setFamilyId: (id: string) => void;
  loginAsUser: (
    user: DemoPersona,
    familyId?: string | null,
    token?: string | null
  ) => void;
  loginAsProvider: (provider: ProviderSession, token?: string | null) => void;
  clearCustomAuth: () => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: DEMO_PERSONAS[0],
  familyId: DEFAULT_FAMILY_ID,
  providerSession: null,
  setPersonaId: () => {},
  setFamilyId: () => {},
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
          authToken?: string | null;
        };
        if (parsed.customUser) setCustomUser(parsed.customUser);
        if (parsed.familyId) setFamilyId(parsed.familyId);
        if (parsed.providerSession) setProviderSession(parsed.providerSession);
        if (parsed.authToken) setWebAuthToken(parsed.authToken);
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
    authToken?: string | null;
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
    setWebAuthToken(null);
    persistAuth({
      customUser: null,
      familyId: DEFAULT_FAMILY_ID,
      providerSession: null,
      authToken: null,
    });
  };

  const loginAsUser = (
    user: DemoPersona,
    newFamilyId?: string | null,
    token?: string | null
  ) => {
    const nextFamily = newFamilyId ?? DEFAULT_FAMILY_ID;
    setProviderSession(null);
    setCustomUser(user);
    setFamilyId(nextFamily);
    setWebAuthToken(token ?? null);
    persistAuth({
      customUser: user,
      familyId: nextFamily,
      providerSession: null,
      authToken: token ?? null,
    });
  };

  const loginAsProvider = (
    provider: ProviderSession,
    token?: string | null
  ) => {
    const resolvedToken = token ?? provider.token ?? null;
    const nextProvider = { ...provider, token: resolvedToken };
    setProviderSession(nextProvider);
    persistAuth({
      customUser,
      familyId,
      providerSession: nextProvider,
    });
  };

  const clearCustomAuth = () => {
    setCustomUser(null);
    setProviderSession(null);
    setFamilyId(DEFAULT_FAMILY_ID);
    setPersonaIdState(DEMO_PERSONAS[0].id);
    setWebAuthToken(null);
    persistAuth({
      customUser: null,
      familyId: DEFAULT_FAMILY_ID,
      providerSession: null,
      authToken: null,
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
        setFamilyId,
        loginAsUser,
        loginAsProvider,
        clearCustomAuth,
      }}
    >
      <div className="min-h-screen flex flex-col bg-[#FAFAF8] text-[#1A1917]">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E9E8E4]">
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#1C1B19] text-[#FAF9F6] flex items-center justify-center">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <Link
                  href="/"
                  className="font-semibold text-base tracking-tight text-[#1A1917]"
                >
                  DailyHelpz
                </Link>
                <p className="text-xs text-[#57554F]">
                  Family Care Coordinator
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!customUser && !providerSession && (
                <label className="flex items-center gap-2 text-xs text-[#57554F]">
                  <span className="hidden sm:inline">Acting as:</span>
                  <select
                    aria-label="Acting as family member"
                    value={persona.id}
                    onChange={(e) => setPersonaId(e.target.value)}
                    className="rounded-xl border border-[#D6D4CE] bg-[#F5F4F0] px-2.5 py-1.5 text-sm font-medium text-[#1A1917] focus:outline-none focus:ring-2 focus:ring-[#1C1B19]"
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6D4CE] bg-[#ECF3EE] px-2.5 py-1.5 text-xs font-medium text-[#26523D]"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{providerSession.name}</span>
                </Link>
              )}

              <Link
                href="/auth"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6D4CE] bg-[#F5F4F0] px-2.5 py-1.5 text-xs font-medium text-[#1A1917] hover:border-[#1C1B19]"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{customUser || providerSession ? "Account" : "Sign in"}</span>
              </Link>

              <Link
                href="/emergency-demo"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E8DCC2] bg-[#F7F1E3] px-2.5 py-1.5 text-xs font-medium text-[#7B5B18] hover:opacity-90 transition-opacity"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Urgent Demo</span>
              </Link>
            </div>
          </div>

          {/* Desktop / Tablet Nav */}
          <nav className="hidden sm:block border-t border-[#E9E8E4] bg-[#FAFAF8]">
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
                        ? "border-[#1C1B19] text-[#1A1917]"
                        : "border-transparent text-[#57554F] hover:text-[#1A1917]"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                    {item.href === "/requests" && pendingCount > 0 && (
                      <span className="ml-1 rounded-full bg-[#F7F1E3] text-[#7B5B18] px-1.5 py-0.5 text-[10px] font-semibold">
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
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E9E8E4] flex justify-around py-2">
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
                  active ? "text-[#1C1B19]" : "text-[#8C8981]"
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

