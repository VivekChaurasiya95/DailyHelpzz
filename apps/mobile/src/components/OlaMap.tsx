import React, { useMemo } from "react";
import { View } from "react-native";
import { WebView } from "react-native-webview";
import { createOlaMapHtml, type OlaMapOptions } from "@dailyhelpz/shared";

export type OlaMapProps = Omit<OlaMapOptions, "apiKey">;

export default function OlaMap(props: OlaMapProps) {
  const html = useMemo(() => createOlaMapHtml({ ...props,
    apiKey: process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY ?? "",
  }), [props.places, props.location]);
  return <View style={{ height: 300, borderRadius: 16, overflow: "hidden" }}>
    <WebView source={{ html }} originWhitelist={["*"]} javaScriptEnabled
      onShouldStartLoadWithRequest={(request: { url: string }) => request.url === "about:blank"}
      style={{ flex: 1 }} scrollEnabled={false} />
  </View>;
}
