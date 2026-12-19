import React, { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Bell,
  ChevronRight,
  FileText,
  Home,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  ShieldAlert,
  User,
  Wrench,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import {
  CARD_SHADOW,
  COLORS,
  DARK_SHADOW,
  getStatusStyle,
  ICON_STROKE,
  RADII,
  SPACE,
  TYPE,
} from "@/theme";
import { usePersona } from "@/lib/api";

interface TabBarLikeProps {
  state: {
    index: number;
    routes: Array<{ key: string; name: string }>;
  };
  emitter?: {
    emit: (event: {
      type: "tabPress";
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented?: boolean };
  };
  navigateToTab?: (routeKey: string) => void;
  navigation?: {
    emit: (event: {
      type: "tabPress";
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
}

export function safeHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
) {
  Haptics.impactAsync(style).catch(() => {});
}

export function StatusPill({ status }: { status: string }) {
  const { bg, ink, label } = getStatusStyle(status);
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: ink }]}>{label}</Text>
    </View>
  );
}

/**
 * Circular profile avatar button opening the family persona switcher sheet.
 */
export function ProfileAvatarButton({
  size = 40,
  darkSurface = false,
}: {
  size?: number;
  darkSurface?: boolean;
}) {
  const { persona, isAuthenticated, providerSession, clearCustomAuth } =
    usePersona();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <Pressable
        onPress={() => {
          safeHaptic();
          setOpen(true);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Switch persona, currently ${persona.name}`}
        style={({ pressed }) => [
          styles.avatarBtn,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: darkSurface
              ? "rgba(250, 249, 246, 0.24)"
              : COLORS.borderStrong,
            backgroundColor: darkSurface
              ? COLORS.surfaceDarkElevated
              : COLORS.surfaceTint,
            transform: [{ scale: pressed ? 0.96 : 1 }],
          },
        ]}
      >
        <Text
          style={[
            styles.avatarBtnText,
            {
              color: darkSurface ? COLORS.inkOnDark : COLORS.ink,
              fontSize: Math.round(size * 0.32),
            },
          ]}
        >
          {providerSession ? "SP" : persona.initials}
        </Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>
              {providerSession
                ? providerSession.name
                : isAuthenticated
                ? persona.name
                : "Welcome to DailyHelpz"}
            </Text>
            <Text style={styles.sheetSub}>
              {providerSession
                ? providerSession.serviceTag
                : isAuthenticated
                ? persona.roleLabel
                : "Sign in or create an account as a Family Member or Service Provider."}
            </Text>

            <View style={styles.sheetDivider} />

            {providerSession && (
              <Pressable
                onPress={() => {
                  safeHaptic();
                  setOpen(false);
                  router.push("/provider-portal" as never);
                }}
                style={({ pressed }) => [
                  styles.urgentRow,
                  { backgroundColor: COLORS.surfaceTint, borderColor: COLORS.borderTint, marginBottom: 8 },
                  pressed && styles.pressedCard,
                ]}
              >
                <View style={[styles.urgentIconWrap, { backgroundColor: COLORS.primary }]}>
                  <Wrench size={18} color="#FFFFFF" strokeWidth={ICON_STROKE} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.urgentRowTitle, { color: COLORS.primary }]}>
                    Service Provider Portal
                  </Text>
                  <Text style={[styles.urgentRowSub, { color: COLORS.inkSecondary }]}>
                    Manage bookings &amp; profile ({providerSession.name})
                  </Text>
                </View>
                <ChevronRight size={16} color={COLORS.primary} strokeWidth={ICON_STROKE} />
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                safeHaptic();
                setOpen(false);
                router.push("/auth" as never);
              }}
              style={({ pressed }) => [
                styles.urgentRow,
                { backgroundColor: COLORS.primary, borderColor: COLORS.primary, marginBottom: 8 },
                pressed && styles.pressedCard,
              ]}
            >
              <View style={[styles.urgentIconWrap, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                <LogIn size={18} color="#FFFFFF" strokeWidth={ICON_STROKE} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.urgentRowTitle, { color: "#FFFFFF" }]}>
                  {isAuthenticated ? "Switch Account / Register" : "Sign In / Register"}
                </Text>
                <Text style={[styles.urgentRowSub, { color: "#D1FAE5" }]}>
                  Family Member or Service Provider
                </Text>
              </View>
              <ChevronRight size={16} color="#FFFFFF" strokeWidth={ICON_STROKE} />
            </Pressable>

            {isAuthenticated && (
              <Pressable
                onPress={() => {
                  safeHaptic();
                  clearCustomAuth();
                  setOpen(false);
                  router.replace("/auth" as never);
                }}
                style={({ pressed }) => [
                  styles.urgentRow,
                  { backgroundColor: COLORS.roseBg, borderColor: COLORS.roseBg, marginBottom: 8 },
                  pressed && styles.pressedCard,
                ]}
              >
                <View style={[styles.urgentIconWrap, { backgroundColor: "#FFFFFF" }]}>
                  <LogOut size={18} color={COLORS.roseInk} strokeWidth={ICON_STROKE} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.urgentRowTitle, { color: COLORS.roseInk }]}>
                    Sign Out
                  </Text>
                  <Text style={[styles.urgentRowSub, { color: COLORS.roseInk }]}>
                    Return to role selection screen
                  </Text>
                </View>
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                safeHaptic();
                setOpen(false);
                router.push("/emergency-demo");
              }}
              style={({ pressed }) => [
                styles.urgentRow,
                pressed && styles.pressedCard,
              ]}
            >
              <View style={styles.urgentIconWrap}>
                <ShieldAlert
                  size={18}
                  color={COLORS.amberInk}
                  strokeWidth={ICON_STROKE}
                />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.urgentRowTitle}>Urgent escalation demo</Text>
                <Text style={styles.urgentRowSub}>
                  Simulation only — no real calls are placed
                </Text>
              </View>
              <ChevronRight
                size={16}
                color={COLORS.amberInk}
                strokeWidth={ICON_STROKE}
              />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/**
 * Clean light header shared across secondary tab screens.
 */
export function ScreenHeader({
  eyebrow,
  title,
  rightSlot,
}: {
  eyebrow: string;
  title: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <View style={styles.screenHeader}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.screenEyebrow}>{eyebrow}</Text>
        <Text style={styles.screenTitle}>{title}</Text>
      </View>
      <View style={styles.headerRight}>
        {rightSlot}
        <ProfileAvatarButton size={40} />
      </View>
    </View>
  );
}

/**
 * Quiet 5-slot bottom navigation bar:
 * Home | Requests | (+) New Request | Activity | Family
 */
export function FloatingTabBar({
  state,
  emitter,
  navigateToTab,
  navigation,
}: TabBarLikeProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const activeRouteName = state.routes[state.index]?.name;

  const navigateTo = (routeName: string) => {
    const route = state.routes.find((r) => r.name === routeName);
    if (!route) return;
    const isFocused = activeRouteName === routeName;
    const event = emitter
      ? emitter.emit({
          type: "tabPress",
          target: route.key,
          canPreventDefault: true,
        })
      : navigation?.emit({
          type: "tabPress",
          target: route.key,
          canPreventDefault: true,
        });
    if (!isFocused && !event?.defaultPrevented) {
      safeHaptic();
      if (navigateToTab) {
        navigateToTab(route.key);
      } else {
        navigation?.navigate(route.name);
      }
    }
  };

  const renderTabButton = (
    routeName: string,
    label: string,
    renderIcon: (active: boolean) => React.ReactNode
  ) => {
    const active = activeRouteName === routeName;
    return (
      <Pressable
        key={routeName}
        onPress={() => navigateTo(routeName)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.tabBtn,
          { opacity: pressed ? 0.6 : 1 },
        ]}
      >
        {renderIcon(active)}
        <View style={[styles.activeDot, { opacity: active ? 1 : 0 }]} />
      </Pressable>
    );
  };

  const bottomPad = Math.max(insets.bottom, Platform.OS === "ios" ? 16 : 12);

  return (
    <View style={[styles.tabBarOuter, { paddingBottom: bottomPad }]}>
      <View style={styles.tabBarInner}>
        {renderTabButton("index", "Home", (active) => (
          <Home
            size={20}
            color={active ? COLORS.ink : COLORS.inkMuted}
            strokeWidth={active ? 2 : ICON_STROKE}
          />
        ))}
        {renderTabButton("requests", "Requests", (active) => (
          <FileText
            size={20}
            color={active ? COLORS.ink : COLORS.inkMuted}
            strokeWidth={active ? 2 : ICON_STROKE}
          />
        ))}

        {/* Elevated Center Circular Action Button */}
        <Pressable
          onPress={() => {
            safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
            router.push("/requests/new");
          }}
          accessibilityRole="button"
          accessibilityLabel="Create new assistance request"
          style={({ pressed }) => [
            styles.fabWrap,
            { transform: [{ scale: pressed ? 0.94 : 1 }] },
          ]}
        >
          <View style={styles.fabHalo}>
            <View style={styles.fabCore}>
              <Plus size={22} color={COLORS.inkOnDark} strokeWidth={2} />
            </View>
          </View>
        </Pressable>

        {renderTabButton("nearby", "Map", (active) => (
          <View style={{ alignItems: "center", gap: 2 }}>
            <MapPin
              size={20}
              color={active ? COLORS.ink : COLORS.inkMuted}
              strokeWidth={active ? 2 : ICON_STROKE}
            />
            <Text style={{ fontSize: 10, color: active ? COLORS.ink : COLORS.inkMuted }}>
              Map
            </Text>
          </View>
        ))}
        {renderTabButton("activity", "Activity", (active) => (
          <Bell
            size={20}
            color={active ? COLORS.ink : COLORS.inkMuted}
            strokeWidth={active ? 2 : ICON_STROKE}
          />
        ))}
        {renderTabButton("family", "Family", (active) => (
          <User
            size={20}
            color={active ? COLORS.ink : COLORS.inkMuted}
            strokeWidth={active ? 2 : ICON_STROKE}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarBtn: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  avatarBtnText: {
    fontWeight: "500",
    letterSpacing: 0.2,
  },
  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.lg,
    backgroundColor: COLORS.bg,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.sm,
  },
  screenEyebrow: {
    ...TYPE.meta,
    color: COLORS.inkMuted,
  },
  screenTitle: {
    ...TYPE.display,
  },
  providerPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surfaceTint,
    borderColor: COLORS.borderTint,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
  },
  providerPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  authBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  authBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  pill: {
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADII.pill,
  },
  pillText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    letterSpacing: 0.1,
  },
  // Floating Tab Bar
  tabBarOuter: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    paddingTop: SPACE.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  tabBarInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    height: 48,
    paddingHorizontal: SPACE.sm,
  },
  tabBtn: {
    flex: 1,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACE.xs,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.ink,
  },
  fabWrap: {
    width: 64,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -20,
  },
  fabHalo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.halo,
    alignItems: "center",
    justifyContent: "center",
  },
  fabCore: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surfaceDark,
    alignItems: "center",
    justifyContent: "center",
    ...DARK_SHADOW,
  },
  // Modal bottom sheet (outer 24, inner options 16)
  modalBackdrop: {
    flex: 1,
    backgroundColor: COLORS.scrim,
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.md,
    paddingBottom: SPACE.section,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.borderStrong,
    alignSelf: "center",
    marginBottom: SPACE.lg,
  },
  sheetTitle: {
    ...TYPE.heading,
    fontSize: 20,
    lineHeight: 26,
  },
  sheetSub: {
    ...TYPE.bodyMuted,
    marginTop: SPACE.xs,
  },
  sheetOptions: {
    gap: SPACE.sm,
    marginTop: SPACE.xl,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
    padding: SPACE.md,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  sheetOptionSelected: {
    borderColor: COLORS.surfaceDark,
    backgroundColor: COLORS.surface,
  },
  pressedCard: {
    transform: [{ scale: 0.985 }],
    opacity: 0.92,
  },
  optionAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.avatarNeutral,
    alignItems: "center",
    justifyContent: "center",
  },
  optionAvatarText: {
    fontSize: 13,
    fontWeight: "500",
    color: COLORS.ink,
  },
  optionName: {
    ...TYPE.title,
    fontSize: 15,
  },
  optionRole: {
    ...TYPE.meta,
  },
  checkBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceDark,
    alignItems: "center",
    justifyContent: "center",
  },
  sheetDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.border,
    marginVertical: SPACE.lg,
  },
  urgentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
    padding: SPACE.md,
    borderRadius: RADII.md,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
  },
  urgentIconWrap: {
    width: 36,
    height: 36,
    borderRadius: RADII.xs,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  urgentRowTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.amberInk,
  },
  urgentRowSub: {
    fontSize: 12,
    color: COLORS.amberInk,
    opacity: 0.82,
  },
});
