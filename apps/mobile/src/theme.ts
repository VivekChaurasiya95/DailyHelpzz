import { Platform } from "react-native";

/**
 * DailyHelpz Design Tokens
 * Warm stone monochromatic ramp with deep ink charcoal and restrained semantic tones.
 */
export const COLORS = {
  // Surfaces
  bg: "#FAFAF8",
  bgSoft: "#F3F2EE",
  surface: "#FFFFFF",
  surfaceMuted: "#F5F4F0",
  surfaceTint: "#F0EFEA",
  surfaceDark: "#1C1B19",
  surfaceDarkElevated: "#2A2926",
  border: "#E9E8E4",
  borderStrong: "#D6D4CE",
  borderTint: "#E2E0DA",

  // Typography hierarchy
  ink: "#1A1917",
  inkSecondary: "#57554F",
  inkMuted: "#8C8981",
  inkOnDark: "#FAF9F6",
  inkOnDarkMuted: "#A8A49C",

  // Primary action & halo
  primary: "#1C1B19",
  primaryDark: "#121110",
  halo: "rgba(28, 27, 25, 0.08)",
  scrim: "rgba(26, 25, 23, 0.42)",

  // Avatar quiet tonal palette
  avatarNeutral: "#ECEAE4",
  avatarWarm: "#F0EAE4",
  avatarSage: "#E6ECE8",

  // Semantic tones (soft, low-chroma — used strictly for status)
  amberBg: "#F7F1E3",
  amberBorder: "#E8DCC2",
  amberInk: "#7B5B18",
  amberDot: "#A47A24",
  blueBg: "#EEF2F7",
  blueInk: "#354B6E",
  emeraldBg: "#ECF3EE",
  emeraldInk: "#26523D",
  roseBg: "#F6ECEE",
  roseInk: "#7F303D",
  roseDot: "#A34554",
  slateBg: "#F1F0EC",
  slateInk: "#43413C",
} as const;

// Strict 4px rhythm spacing scale
export const SPACE = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  section: 32,
  hero: 40,
} as const;

// Mathematically consistent radius scale (nested = outer - padding)
export const RADII = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

// Weight discipline: 400 regular, 500 medium, 600 semibold (no 700/800 shouting)
export const TYPE = {
  display: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "600" as const,
    letterSpacing: -0.6,
    color: COLORS.ink,
  },
  hero: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "600" as const,
    letterSpacing: -0.5,
    color: COLORS.inkOnDark,
  },
  heading: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600" as const,
    letterSpacing: -0.3,
    color: COLORS.ink,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "500" as const,
    letterSpacing: -0.2,
    color: COLORS.ink,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "400" as const,
    color: COLORS.ink,
  },
  bodyMuted: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "400" as const,
    color: COLORS.inkSecondary,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400" as const,
    color: COLORS.inkMuted,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
    color: COLORS.inkSecondary,
  },
  caption: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500" as const,
    color: COLORS.inkMuted,
  },
  numeric: {
    fontVariant: ["tabular-nums"] as ("tabular-nums")[],
  },
} as const;

export const ICON_STROKE = 1.75;

// Quiet, restrained shadows (zero colored glows)
export const CARD_SHADOW = Platform.select({
  ios: {
    shadowColor: "#1A1917",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: "#1A1917",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
  },
});

export const SOFT_SHADOW = Platform.select({
  ios: {
    shadowColor: "#1A1917",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.035,
    shadowRadius: 8,
  },
  android: {
    elevation: 1,
  },
  default: {
    shadowColor: "#1A1917",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
  },
});

export const DARK_SHADOW = Platform.select({
  ios: {
    shadowColor: "#121110",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {
    shadowColor: "#121110",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
});

const STATUS_LABELS: Record<string, string> = {
  COMPLETED: "Completed",
  GRANTED: "Active",
  APPROVED: "Approved",
  IN_PROGRESS: "In progress",
  PENDING: "Pending",
  AWAITING_APPROVAL: "Needs review",
  PLAN_READY: "Plan ready",
  REJECTED: "Declined",
  REVOKED: "Revoked",
  CANCELLED: "Cancelled",
};

export function getStatusStyle(status: string): {
  bg: string;
  ink: string;
  dot: string;
  label: string;
} {
  const label =
    STATUS_LABELS[status] ??
    status
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/^\w/, (c) => c.toUpperCase());

  switch (status) {
    case "COMPLETED":
    case "GRANTED":
    case "APPROVED":
      return {
        bg: COLORS.emeraldBg,
        ink: COLORS.emeraldInk,
        dot: COLORS.emeraldInk,
        label,
      };
    case "IN_PROGRESS":
      return {
        bg: COLORS.blueBg,
        ink: COLORS.blueInk,
        dot: COLORS.blueInk,
        label,
      };
    case "AWAITING_APPROVAL":
    case "PLAN_READY":
      return {
        bg: COLORS.amberBg,
        ink: COLORS.amberInk,
        dot: COLORS.amberDot,
        label,
      };
    case "REJECTED":
    case "REVOKED":
    case "CANCELLED":
      return {
        bg: COLORS.roseBg,
        ink: COLORS.roseInk,
        dot: COLORS.roseDot,
        label,
      };
    default:
      return {
        bg: COLORS.slateBg,
        ink: COLORS.slateInk,
        dot: COLORS.inkMuted,
        label,
      };
  }
}
