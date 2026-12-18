"use client";

import { useEffect, useState } from "react";
import { apiFetch, DEFAULT_FAMILY_ID } from "@/lib/api";
import { usePersona } from "@/components/AppShell";

interface ActivityEvent {
  id: string;
  eventType: string;
  summary: string;
  createdAt: string;
  actor: { displayName: string } | null;
}

export default function ActivityPage() {
  const { persona } = usePersona();
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ events: ActivityEvent[] }>(
      `/api/families/${DEFAULT_FAMILY_ID}/activity`,
      persona.id
    )
      .then((res) => setEvents(res.events))
      .finally(() => setLoading(false));
  }, [persona.id]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold">Activity &amp; Audit Log</h1>
        <p className="text-sm text-[#55625d]">
          Every consent change, plan generation, approval, and coordination task
          is recorded with actor and timestamp.
        </p>
      </div>

      {loading ? (
        <div className="h-40 rounded-xl bg-white border border-[#e4dfd5] animate-pulse" />
      ) : (
        <div className="rounded-2xl bg-white border border-[#e4dfd5] divide-y divide-[#f0ece3]">
          {events.map((ev) => (
            <div key={ev.id} className="p-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-[#1c2421]">{ev.summary}</p>
                <p className="text-xs text-[#55625d] mt-1">
                  Actor: {ev.actor?.displayName ?? "System"} ·{" "}
                  {new Date(ev.createdAt).toLocaleString()}
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-mono bg-[#f7f5f0] px-2.5 py-1 rounded text-[#55625d]">
                {ev.eventType}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

