"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Compass,
  HeartHandshake,
  Home,
  ShieldAlert,
  Users,
  ClipboardList,
} from "lucide-react";
import { apiFetch, DEFAULT_FAMILY_ID, DEMO_PERSONAS, type DemoPersona } from "@/lib/api";

interface PersonaContextValue {
  persona: DemoPersona;
  setPersonaId: (id: string) => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: DEMO_PERSONAS[0],
  setPersonaId: () => {},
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
  const [personaId, setPersonaId] = useState<string>(DEMO_PERSONAS[0].id);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const pathname = usePathname();

  const persona =
    DEMO_PERSONAS.find((p) => p.id === personaId) ?? DEMO_PERSONAS[0];

  useEffect(() => {
    let active = true;
    apiFetch<{ requests: Array<{ status: string }> }>(
      `/api/families/${DEFAULT_FAMILY_ID}`,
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
  }, [persona.id, pathname]);

  return (
    <PersonaContext.Provider value={{ persona, setPersonaId }}>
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

            <div className="flex items-center gap-3">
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

