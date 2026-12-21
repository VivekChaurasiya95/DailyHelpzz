"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePersona } from "@/components/AppShell";

export default function FamilyAccess({
  children,
  requireFamily = true,
}: {
  children: ReactNode;
  requireFamily?: boolean;
}) {
  const { sessionReady, persona, familyId } = usePersona();

  if (!sessionReady) return <p role="status">Loading your session…</p>;

  if (!persona.id || (requireFamily && !familyId)) {
    return (
      <section className="space-y-3 rounded-2xl border border-[#E9E8E4] bg-white p-6">
        <h1 className="text-xl font-semibold">
          {persona.id ? "Join a family to continue" : "Sign in to continue"}
        </h1>
        <Link
          href={persona.id ? "/family" : "/auth"}
          className="inline-block rounded-lg bg-[#1C1B19] px-4 py-2 text-sm font-medium text-white"
        >
          {persona.id ? "Enter a family invite code" : "Sign in or create an account"}
        </Link>
      </section>
    );
  }

  return <div key={requireFamily ? `${persona.id}:${familyId}` : persona.id}>{children}</div>;
}
