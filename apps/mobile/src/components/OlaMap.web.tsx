import React, { useMemo, useState } from "react";
import { createOlaMapHtml } from "@dailyhelpz/shared";
import type { OlaMapProps } from "./OlaMap";

export default function OlaMap({
  title = "Ola Maps",
  expanded: controlledExpanded,
  onExpandedChange,
  modalOnly = false,
  ...mapOptions
}: OlaMapProps) {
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
        apiKey: process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY ?? "",
      }),
    [mapOptions.places, mapOptions.location, mapOptions.routeTo]
  );

  return (
    <>
      {!modalOnly && (
        <div
          style={{
            position: "relative",
            height: 300,
            width: "100%",
            borderRadius: 16,
            overflow: "hidden",
          }}
        >
          <iframe
            title="Ola Maps — provider locations"
            srcDoc={html}
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            style={{
              display: "block",
              position: "absolute",
              inset: 0,
              height: "100%",
              width: "100%",
              border: 0,
            }}
          />
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Enlarge map"
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              background: "transparent",
              border: 0,
              cursor: "pointer",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "flex-start",
              padding: 12,
            }}
          >
            <span
              style={{
                background: "rgba(255,255,255,0.94)",
                color: "#1c2421",
                fontSize: 12,
                fontWeight: 600,
                padding: "6px 10px",
                borderRadius: 999,
                border: "1px solid #d9dfd9",
              }}
            >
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
          style={{
            position: "fixed",
              inset: 0,
              width: "100vw",
              height: "100dvh",
              zIndex: 9999,
              background: "#f8faf9",
              display: "flex",
              flexDirection: "column",
              alignItems: "stretch",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "12px 16px",
                background: "#ffffff",
                borderBottom: "1px solid #e2e8f0",
                flexShrink: 0,
              }}
            >
              <strong style={{ fontSize: 16, color: "#1c2421" }}>
                {mapOptions.routeTo?.name
                  ? `Route to ${mapOptions.routeTo.name}`
                  : title}
              </strong>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                style={{
                  padding: "6px 12px",
                  borderRadius: 999,
                  border: "1px solid #cbd5e1",
                  background: "#f1f5f9",
                  color: "#1c2421",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
            <div
              style={{
                position: "relative",
                flex: 1,
                width: "100%",
                minHeight: 0,
              }}
            >
              <iframe
                title={`${title} — enlarged`}
                srcDoc={html}
                sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  border: 0,
                }}
              />
            </div>
          </div>
      )}
    </>
  );
}
