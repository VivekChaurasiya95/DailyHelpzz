"use client";

import { useMemo } from "react";
import { createOlaMapHtml, type OlaMapOptions } from "@dailyhelpz/shared";

export default function OlaMap(props: Omit<OlaMapOptions, "apiKey">) {
  const html = useMemo(() => createOlaMapHtml({ ...props,
    apiKey: process.env.NEXT_PUBLIC_OLA_MAPS_API_KEY ?? "",
  }), [props.places, props.location]);
  return <iframe title="Ola Maps — provider locations" srcDoc={html}
    sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
    className="w-full h-[300px] rounded-2xl border border-[#d6ebe2]" />;
}
