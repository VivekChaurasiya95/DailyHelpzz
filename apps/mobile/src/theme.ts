import { Platform } from "react-native";

export const COLORS = {
  bg: "#F6F4EF",
  surface: "#FFFFFF",
  surfaceMuted: "#FAF8F4",
  surfaceTint: "#EBF5F1",
  border: "#E6E1D6",
  borderTint: "#CBE4DA",
  ink: "#0F172A",
  inkSecondary: "#475569",
  inkMuted: "#64748B",
  primary: "#155E4B",
  primaryDark: "#0F4638",
  amberBg: "#FEF3C7",
  amberBorder: "#FCD34D",
  amberInk: "#92400E",
  blueBg: "#DBEAFE",
  blueInk: "#1E40AF",
  emeraldBg: "#D1FAE5",
  emeraldInk: "#065F46",
  roseBg: "#FFE4E6",
  roseInk: "#9F1239",
  slateBg: "#F1F5F9",
  slateInk: "#334155",
} as const;

export const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
  },
  android: {
    elevation: 2,
  },
  default: {},
});

export function getStatusStyle(status: string): {
  bg: string;
  ink: string;
  label: string;
} {
  const label = status.replace(/_/g, " ");
  switch (status) {
    case "COMPLETED":
    case "GRANTED":
    case "APPROVED":
      return { bg: COLORS.emeraldBg, ink: COLORS.emeraldInk, label };
    case "IN_PROGRESS":
      return { bg: COLORS.blueBg, ink: COLORS.blueInk, label };
    case "AWAITING_APPROVAL":
    case "PLAN_READY":
      return { bg: COLORS.amberBg, ink: COLORS.amberInk, label };
    case "REJECTED":
    case "REVOKED":
    case "CANCELLED":
      return { bg: COLORS.roseBg, ink: COLORS.roseInk, label };
    default:
      return { bg: COLORS.slateBg, ink: COLORS.slateInk, label };
  }
}

