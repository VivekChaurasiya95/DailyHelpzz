"use client";

import { useMemo, useState } from "react";
import { createOlaMapHtml, type OlaMapOptions } from "@dailyhelpz/shared";

export default function OlaMap({
  title = "Ola Maps",
  expanded: controlledExpanded,
  onExpandedChange,
  modalOnly = false,
  ...mapOptions
}: Omit<OlaMapOptions, "apiKey"> & {
  title?: string;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  modalOnly?: boolean;
}) {
  const [internalExpanded, setInternalExpanded] = useState(false);
  const isExpanded = controlledExpanded ?? internalExpanded;

  const setExpanded = (next: boolean) => {
    setInternalExpanded(next);
    onExpandedChange?.(next);
  };

  const html = useMemo(
    () =>
      createOlaMapHtml({
        ...mapOptions,
        apiKey: process.env.NEXT_PUBLIC_OLA_MAPS_API_KEY ?? "",
      }),
    [mapOptions.places, mapOptions.location, mapOptions.routeTo]
  );

  return (
    <>
      {!modalOnly && (
        <div className="relative w-full h-[300px] rounded-2xl overflow-hidden border border-[#E9E8E4]">
          <iframe
            title="Ola Maps — provider locations"
            srcDoc={html}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            className="block w-full h-full border-0"
          />
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Enlarge map"
            className="absolute inset-0 w-full h-full bg-transparent border-0 cursor-pointer flex items-end justify-start p-3"
          >
            <span className="bg-white/95 text-[#1c2421] text-xs font-semibold px-2.5 py-1.5 rounded-full border border-[#d9dfd9] shadow-sm">
              Click to enlarge
            </span>
          </button>
        </div>
      )}

      {isExpanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 bg-[#f8faf9] flex flex-col"
        >
          <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-[#e2e8f0]">
            <span className="font-semibold text-[#1c2421]">
              {mapOptions.routeTo?.name
                ? `Route to ${mapOptions.routeTo.name}`
                : title}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="px-3 py-1.5 rounded-full border border-[#cbd5e1] bg-[#f1f5f9] text-sm font-semibold text-[#1c2421] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="relative flex-1 w-full min-h-0">
            <iframe
              title="Ola Maps — enlarged"
              srcDoc={html}
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
              className="block absolute inset-0 w-full h-full border-0"
            />
          </div>
        </div>
      )}
    </>
  );
}
