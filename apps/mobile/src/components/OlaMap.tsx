import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { Maximize2, X } from "lucide-react-native";
import { createOlaMapHtml, type OlaMapOptions } from "@dailyhelpz/shared";
import { COLORS } from "@/theme";

export type OlaMapProps = Omit<OlaMapOptions, "apiKey"> & {
  title?: string;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  modalOnly?: boolean;
};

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
        <View style={styles.card}>
          <WebView
            source={{ html }}
            originWhitelist={["*"]}
            javaScriptEnabled
            onShouldStartLoadWithRequest={(request: { url: string }) =>
              request.url === "about:blank"
            }
            style={styles.webview}
            scrollEnabled={false}
          />
          <Pressable
            onPress={() => setExpanded(true)}
            accessibilityRole="button"
            accessibilityLabel="Enlarge map"
            style={styles.tapOverlay}
          >
            <View style={styles.expandBadge}>
              <Maximize2 size={13} color={COLORS.ink} />
              <Text style={styles.expandText}>Tap to enlarge</Text>
            </View>
          </Pressable>
        </View>
      )}

      <Modal
        visible={isExpanded}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setExpanded(false)}
      >
        <SafeAreaView style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {mapOptions.routeTo?.name
                ? `Route to ${mapOptions.routeTo.name}`
                : title}
            </Text>
            <TouchableOpacity
              onPress={() => setExpanded(false)}
              accessibilityRole="button"
              accessibilityLabel="Close enlarged map"
              style={styles.closeBtn}
            >
              <X size={18} color={COLORS.ink} />
              <Text style={styles.closeText}>Close</Text>
            </TouchableOpacity>
          </View>
          <WebView
            source={{ html }}
            originWhitelist={["*"]}
            javaScriptEnabled
            onShouldStartLoadWithRequest={(request: { url: string }) =>
              request.url === "about:blank"
            }
            style={styles.webview}
          />
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    height: 300,
    borderRadius: 16,
    overflow: "hidden",
    position: "relative",
    backgroundColor: COLORS.surfaceMuted,
  },
  webview: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  tapOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "flex-end",
    alignItems: "flex-start",
    padding: 12,
  },
  expandBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.94)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  expandText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.ink,
  },
  modalRoot: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    backgroundColor: COLORS.surface,
    gap: 12,
  },
  modalTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.ink,
  },
  closeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  closeText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.ink,
  },
});
