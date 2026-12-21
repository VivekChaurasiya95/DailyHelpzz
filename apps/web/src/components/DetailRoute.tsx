"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import FamilyAccess from "@/components/FamilyAccess";

export default function DetailRoute({
  section,
  detailPage,
  children,
}: {
  section: "family" | "requests";
  detailPage: "member" | "detail";
  children: (id: string) => ReactNode;
}) {
  return (
    <FamilyAccess>
      <Suspense fallback={<p role="status">Loading details…</p>}>
        <DetailContent section={section} detailPage={detailPage}>
          {children}
        </DetailContent>
      </Suspense>
    </FamilyAccess>
  );
}

function DetailContent({
  section,
  detailPage,
  children,
}: {
  section: string;
  detailPage: string;
  children: (id: string) => ReactNode;
}) {
  const search = useSearchParams();
  const [legacyId, setLegacyId] = useState<string | null>(null);

  useEffect(() => {
    const segments = window.location.pathname.split("/").filter(Boolean);
    setLegacyId(segments.length === 2 && segments[0] === section && segments[1] !== detailPage
      ? segments[1]
      : "");
  }, [section, detailPage]);

  const id = search.get("id") ?? legacyId;
  if (id === null) return <p role="status">Loading details…</p>;
  if (!/^[\w-]+$/.test(id)) {
    return (
      <section className="space-y-3">
        <h1 className="text-xl font-semibold">This link is incomplete</h1>
        <Link className="underline" href={`/${section}`}>Back to {section}</Link>
      </section>
    );
  }
  return <div key={id}>{children(id)}</div>;
}
