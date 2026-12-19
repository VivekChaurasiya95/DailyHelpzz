import React, { useMemo } from "react";
import { createOlaMapHtml } from "@dailyhelpz/shared";
import type { OlaMapProps } from "./OlaMap";

export default function OlaMap(props: OlaMapProps) {
  const html = useMemo(() => createOlaMapHtml({ ...props,
    apiKey: process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY ?? "",
  }), [props.places, props.location]);
  return <iframe title="Ola Maps — provider locations" srcDoc={html}
    sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    style={{ height: 300, width: "100%", border: 0, borderRadius: 16 }} />;
}
