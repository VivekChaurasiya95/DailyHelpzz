import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AlertCircle,
  ArrowRight,
  Car,
  Check,
  ChevronRight,
  ClipboardCheck,
  HeartPulse,
  Home as HomeIcon,
  Plus,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import {
  CARD_SHADOW,
  COLORS,
  DARK_SHADOW,
  getStatusStyle,
  ICON_STROKE,
  RADII,
  SOFT_SHADOW,
  SPACE,
  TYPE,
} from "@/theme";
import { ProfileAvatarButton, safeHaptic } from "@/components/PremiumUI";
import { WavePattern } from "@/components/WavePattern";

interface FamilyDashboardData {
  id: string;
  name: string;
  profiles: Array<{
    id: string;
    displayName: string;
    relationshipLabel: string;
    consents: Array<{ id: string; scope: string; status: string }>;
  }>;
  requests: Array<{
    id: string;
    category: string;
    originalMessage: string;
    normalizedSummary: string | null;
    status: string;
    createdAt: string;
    requesterProfile: { displayName: string };
    tasks?: Array<{
      id: string;
      type: string;
      status: string;
      assignedToUser: { id: string; displayName: string } | null;
    }>;
  }>;
  activityEvents: Array<{
    id: string;
    eventType: string;
    summary: string;
    createdAt: string;
  }>;
}

const FILTER_OPTIONS = [
  { label: "All", value: "ALL" },
  { label: "Review", value: "AWAITING_APPROVAL" },
  { label: "Active", value: "IN_PROGRESS" },
  { label: "Done", value: "COMPLETED" },
] as const;

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getCategoryIcon(category: string, color: string) {
  switch (category) {
    case "MEDICAL_VISIT_COORDINATION":
      return <HeartPulse size={20} color={color} strokeWidth={ICON_STROKE} />;
    case "TRANSPORT_ASSISTANCE":
      return <Car size={20} color={color} strokeWidth={ICON_STROKE} />;
    case "HOUSEHOLD_HELP":
      return <HomeIcon size={20} color={color} strokeWidth={ICON_STROKE} />;
    default:
      return (
        <ClipboardCheck size={20} color={color} strokeWidth={ICON_STROKE} />
      );
  }
}

function formatCategoryTitle(category: string): string {
  switch (category) {
    case "MEDICAL_VISIT_COORDINATION":
      return "Clinic visit";
    case "TRANSPORT_ASSISTANCE":
      return "Transport";
    case "HOUSEHOLD_HELP":
      return "Household";
    case "URGENT_CONCERN":
      return "Urgent check";
    default:
      return "Care plan";
  }
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function HomeScreen() {
  const { persona, familyId } = usePersona();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [data, setData] = useState<FamilyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [taskBusyId, setTaskBusyId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id || !familyId) {
      setData(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const res = await apiFetch<FamilyDashboardData>(
        `/api/families/${familyId}`,
        persona.id
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach API");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id, familyId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const handleTaskToggle = async (taskId: string, currentStatus: string) => {
    if (currentStatus === "COMPLETED") return;
    safeHaptic();
    setTaskBusyId(taskId);
    try {
      const action = currentStatus === "PENDING" ? "claim" : "complete";
      await apiFetch(`/api/coordination-tasks/${taskId}/${action}`, persona.id, {
        method: "POST",
        body: "{}",
      });
      await load();
    } finally {
      setTaskBusyId(null);
    }
  };

  const filteredRequests = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    return data.requests.filter((r) => {
      const matchStatus = statusFilter === "ALL" || r.status === statusFilter;
      if (!matchStatus) return false;
      if (!q) return true;
      return `${r.normalizedSummary ?? ""} ${r.originalMessage} ${r.category} ${r.requesterProfile.displayName}`
        .toLowerCase()
        .includes(q);
    });
  }, [data, searchQuery, statusFilter]);

  const checklistTasks = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();
    const rawTasks = data.requests.flatMap((req) =>
      (req.tasks ?? []).map((t) => ({
        id: t.id,
        requestId: req.id,
        title: `${t.type
          .toLowerCase()
          .replace(/_/g, " ")
          .replace(/^\w/, (c) => c.toUpperCase())} for ${req.requesterProfile.displayName}`,
        subtitle: t.assignedToUser
          ? `Assigned to ${t.assignedToUser.displayName}`
          : "Tap checkbox to claim",
        status: t.status,
        isTask: true,
      }))
    );

    const items =
      rawTasks.length > 0
        ? rawTasks
        : data.requests.map((req) => ({
            id: req.id,
            requestId: req.id,
            title: req.normalizedSummary ?? req.originalMessage,
            subtitle: `${req.requesterProfile.displayName} · ${getStatusStyle(req.status).label}`,
            status: req.status,
            isTask: false,
          }));

    return items
      .filter((item) => {
        if (statusFilter === "COMPLETED" && item.status !== "COMPLETED") {
          return false;
        }
        if (
          statusFilter === "IN_PROGRESS" &&
          item.status !== "IN_PROGRESS" &&
          item.status !== "PENDING"
        ) {
          return false;
        }
        if (!q) return true;
        return `${item.title} ${item.subtitle}`.toLowerCase().includes(q);
      })
      .slice(0, 6);
  }, [data, searchQuery, statusFilter]);

  const pendingApprovalsCount = useMemo(
    () =>
      data?.requests.filter((r) => r.status === "AWAITING_APPROVAL").length ??
      0,
    [data]
  );

  const heroTopPad = Math.max(insets.top, SPACE.lg) + SPACE.md;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
            tintColor={COLORS.ink}
          />
        }
      >
        {/* Warm Ink Hero Header */}
        <View style={[styles.heroBanner, { paddingTop: heroTopPad }]}>
          <WavePattern variant="header" opacity={0.1} />
          <View style={styles.heroRow}>
            <View style={{ flex: 1, paddingRight: SPACE.md }}>
              <Text style={styles.greeting}>
                {getGreetingPrefix()}, {persona.shortName}
              </Text>
              <Text style={styles.headline}>
                {"What does your\nfamily need today?"}
              </Text>
            </View>
            <ProfileAvatarButton size={44} darkSurface />
          </View>
        </View>

        {/* Overlapping Search Bar with Integrated Filter Toggle */}
        <View style={styles.searchWrap}>
          <View style={styles.searchBar}>
            <Search
              size={18}
              color={COLORS.inkMuted}
              strokeWidth={ICON_STROKE}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search requests and tasks"
              placeholderTextColor={COLORS.inkMuted}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery("")}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X
                  size={16}
                  color={COLORS.inkMuted}
                  strokeWidth={ICON_STROKE}
                />
              </Pressable>
            )}
            <Pressable
              onPress={() => {
                safeHaptic();
                setFilterOpen((v) => !v);
              }}
              accessibilityRole="button"
              accessibilityLabel="Toggle filters"
              style={({ pressed }) => [
                styles.filterBtn,
                filterOpen && { backgroundColor: COLORS.surfaceDarkElevated },
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <SlidersHorizontal
                size={16}
                color={COLORS.inkOnDark}
                strokeWidth={ICON_STROKE}
              />
            </Pressable>
          </View>

          {filterOpen && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = statusFilter === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      safeHaptic();
                      setStatusFilter(opt.value);
                    }}
                    style={[
                      styles.filterChip,
                      active && styles.filterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => {
                  safeHaptic();
                  router.push("/emergency-demo");
                }}
                style={styles.urgentChip}
              >
                <ShieldAlert
                  size={13}
                  color={COLORS.amberInk}
                  strokeWidth={ICON_STROKE}
                />
                <Text style={styles.urgentChipText}>Urgent demo</Text>
              </Pressable>
            </ScrollView>
          )}
        </View>

        {/* Body Content */}
        {loading && !data ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={COLORS.surfaceDark} />
            <Text style={styles.stateText}>
              Loading {persona.shortName}’s family space…
            </Text>
          </View>
        ) : !persona.id || !familyId ? (
          <View style={styles.errorWrap}>
            <View style={styles.errorCard}>
              <Text style={styles.errorTitle}>
                {persona.id ? "Create your family space" : "Sign in to DailyHelpz"}
              </Text>
              <Text style={styles.errorBody}>
                {persona.id
                  ? "Register or create a family space to start coordinating requests, consents, and services."
                  : "Sign in or create an account as a Family Member or Service Provider to get started."}
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.darkBtn,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  safeHaptic();
                  router.push("/auth" as never);
                }}
              >
                <Text style={styles.darkBtnText}>
                  Sign In / Create Account
                </Text>
              </Pressable>
            </View>
          </View>
        ) : error || !data ? (
          <View style={styles.errorWrap}>
            <View style={styles.errorCard}>
              <Text style={styles.errorTitle}>Connection issue</Text>
              <Text style={styles.errorBody}>
                {error ?? "Could not load family data."} Make sure the DailyHelpz
                API is running on port 3001.
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.darkBtn,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  setLoading(true);
                  void load();
                }}
              >
                <Text style={styles.darkBtnText}>Retry</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.body}>
            {/* Pending Approval Callout */}
            {pendingApprovalsCount > 0 && (
              <Pressable
                onPress={() => {
                  safeHaptic();
                  const pending = data.requests.find(
                    (r) => r.status === "AWAITING_APPROVAL"
                  );
                  if (pending) router.push(`/requests/${pending.id}`);
                }}
                style={({ pressed }) => [
                  styles.approvalBanner,
                  pressed && styles.pressed,
                ]}
              >
                <AlertCircle
                  size={18}
                  color={COLORS.amberInk}
                  strokeWidth={ICON_STROKE}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.approvalTitle}>Needs review</Text>
                  <Text style={styles.approvalText}>
                    {pendingApprovalsCount} plan
                    {pendingApprovalsCount === 1 ? "" : "s"} awaiting approval
                  </Text>
                </View>
                <ChevronRight
                  size={16}
                  color={COLORS.amberInk}
                  strokeWidth={ICON_STROKE}
                />
              </Pressable>
            )}

            {/* Care Plans Carousel */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Care plans</Text>
                <Pressable onPress={() => router.push("/requests")}>
                  <Text style={styles.sectionLink}>View all</Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.carouselRow}
              >
                {filteredRequests.length === 0 ? (
                  <Pressable
                    onPress={() => {
                      safeHaptic();
                      router.push("/requests/new");
                    }}
                    style={({ pressed }) => [
                      styles.featureCard,
                      styles.featureCardDark,
                      pressed && styles.pressedCard,
                    ]}
                  >
                    <View
                      style={[
                        styles.featureIconBadge,
                        styles.featureIconBadgeLight,
                      ]}
                    >
                      <Plus
                        size={20}
                        color={COLORS.ink}
                        strokeWidth={ICON_STROKE}
                      />
                    </View>
                    <View style={styles.featureTextBlock}>
                      <Text
                        style={[styles.featureTitle, styles.featureTitleLight]}
                      >
                        New request
                      </Text>
                      <Text
                        style={[styles.featureDesc, styles.featureDescLight]}
                      >
                        Start a consent-first care plan for your family circle
                      </Text>
                    </View>
                    <View style={styles.featureFooter}>
                      <Text style={styles.featureMetaLight}>Get started</Text>
                      <View
                        style={[
                          styles.featureArrowBtn,
                          styles.featureArrowLight,
                        ]}
                      >
                        <ChevronRight
                          size={16}
                          color={COLORS.ink}
                          strokeWidth={ICON_STROKE}
                        />
                      </View>
                    </View>
                  </Pressable>
                ) : (
                  filteredRequests.slice(0, 5).map((req, idx) => {
                    const isDark = idx === 0;
                    return (
                      <Pressable
                        key={req.id}
                        onPress={() => {
                          safeHaptic();
                          router.push(`/requests/${req.id}`);
                        }}
                        style={({ pressed }) => [
                          styles.featureCard,
                          isDark
                            ? styles.featureCardDark
                            : styles.featureCardLight,
                          pressed && styles.pressedCard,
                        ]}
                      >
                        <View
                          style={[
                            styles.featureIconBadge,
                            isDark
                              ? styles.featureIconBadgeLight
                              : styles.featureIconBadgeDark,
                          ]}
                        >
                          {getCategoryIcon(
                            req.category,
                            isDark ? COLORS.ink : COLORS.inkOnDark
                          )}
                        </View>
                        <View style={styles.featureTextBlock}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.featureTitle,
                              isDark
                                ? styles.featureTitleLight
                                : styles.featureTitleDark,
                            ]}
                          >
                            {formatCategoryTitle(req.category)}
                          </Text>
                          <Text
                            numberOfLines={3}
                            style={[
                              styles.featureDesc,
                              isDark
                                ? styles.featureDescLight
                                : styles.featureDescDark,
                            ]}
                          >
                            {req.normalizedSummary ?? req.originalMessage}
                          </Text>
                        </View>
                        <View style={styles.featureFooter}>
                          <Text
                            style={
                              isDark
                                ? styles.featureMetaLight
                                : styles.featureMetaDark
                            }
                          >
                            {req.requesterProfile.displayName.split(" ")[0]}
                          </Text>
                          <View
                            style={[
                              styles.featureArrowBtn,
                              isDark
                                ? styles.featureArrowLight
                                : styles.featureArrowDark,
                            ]}
                          >
                            <ChevronRight
                              size={16}
                              color={isDark ? COLORS.ink : COLORS.inkOnDark}
                              strokeWidth={ICON_STROKE}
                            />
                          </View>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>

            {/* Checklist Tasks Section */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Tasks</Text>
                <Pressable onPress={() => router.push("/activity")}>
                  <Text style={styles.sectionLink}>Timeline</Text>
                </Pressable>
              </View>

              {checklistTasks.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>
                    No matching tasks. Use the + button below to start a request.
                  </Text>
                </View>
              ) : (
                <View style={styles.taskList}>
                  {checklistTasks.map((item) => {
                    const completed = item.status === "COMPLETED";
                    const statusStyle = getStatusStyle(item.status);
                    const busy = taskBusyId === item.id;
                    return (
                      <Pressable
                        key={`${item.isTask ? "t" : "r"}-${item.id}`}
                        onPress={() => {
                          safeHaptic();
                          router.push(`/requests/${item.requestId}`);
                        }}
                        style={({ pressed }) => [
                          styles.taskRow,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Pressable
                          disabled={busy || !item.isTask || completed}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          onPress={() => {
                            if (item.isTask) {
                              void handleTaskToggle(item.id, item.status);
                            } else {
                              router.push(`/requests/${item.requestId}`);
                            }
                          }}
                          style={[
                            styles.checkbox,
                            completed && styles.checkboxChecked,
                          ]}
                        >
                          {busy ? (
                            <ActivityIndicator
                              size="small"
                              color={completed ? COLORS.inkOnDark : COLORS.ink}
                            />
                          ) : completed ? (
                            <Check
                              size={12}
                              color={COLORS.inkOnDark}
                              strokeWidth={2.2}
                            />
                          ) : null}
                        </Pressable>

                        <View style={{ flex: 1, gap: 2 }}>
                          <Text
                            numberOfLines={2}
                            style={[
                              styles.taskTitle,
                              completed && styles.taskTitleDone,
                            ]}
                          >
                            {item.title}
                          </Text>
                          <Text numberOfLines={1} style={styles.taskSub}>
                            {item.subtitle}
                          </Text>
                        </View>

                        <View
                          style={[
                            styles.taskDot,
                            {
                              backgroundColor: completed
                                ? COLORS.borderStrong
                                : item.status === "AWAITING_APPROVAL"
                                ? statusStyle.dot
                                : COLORS.ink,
                            },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Care Circle Strip */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Care circle</Text>
                <Pressable onPress={() => router.push("/family")}>
                  <Text style={styles.sectionLink}>Permissions</Text>
                </Pressable>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: SPACE.md, paddingRight: SPACE.xs }}
              >
                {data.profiles.map((member) => {
                  const grantedCount = member.consents.filter(
                    (c) => c.status === "GRANTED"
                  ).length;
                  return (
                    <Pressable
                      key={member.id}
                      onPress={() => {
                        safeHaptic();
                        router.push(`/family/${member.id}`);
                      }}
                      style={({ pressed }) => [
                        styles.memberCard,
                        pressed && styles.pressedCard,
                      ]}
                    >
                      <View style={styles.memberTop}>
                        <View style={styles.memberAvatar}>
                          <Text style={styles.memberAvatarText}>
                            {getInitials(member.displayName)}
                          </Text>
                        </View>
                        <ArrowRight
                          size={14}
                          color={COLORS.inkMuted}
                          strokeWidth={ICON_STROKE}
                        />
                      </View>
                      <View style={{ gap: 2 }}>
                        <Text style={styles.memberName} numberOfLines={1}>
                          {member.displayName}
                        </Text>
                        <Text style={styles.memberRole} numberOfLines={1}>
                          {member.relationshipLabel}
                        </Text>
                      </View>
                      <Text style={styles.memberConsent}>
                        {grantedCount} active consent
                        {grantedCount === 1 ? "" : "s"}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingBottom: SPACE.section,
  },
  // Hero Header
  heroBanner: {
    backgroundColor: COLORS.surfaceDark,
    paddingHorizontal: SPACE.xl,
    paddingBottom: 48,
    borderBottomLeftRadius: RADII.xl,
    borderBottomRightRadius: RADII.xl,
    overflow: "hidden",
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  greeting: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
    color: COLORS.inkOnDarkMuted,
    marginBottom: SPACE.xs,
  },
  headline: {
    ...TYPE.hero,
  },
  // Overlapping Search Bar (outer 16, inner padding 8 -> button 8)
  searchWrap: {
    marginTop: -24,
    paddingHorizontal: SPACE.xl,
    gap: SPACE.sm,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingLeft: SPACE.lg,
    paddingRight: SPACE.xs,
    height: 48,
    gap: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  searchInput: {
    flex: 1,
    ...TYPE.body,
    paddingVertical: 0,
  },
  filterBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceDark,
    alignItems: "center",
    justifyContent: "center",
  },
  filterChipsRow: {
    flexDirection: "row",
    gap: SPACE.sm,
    paddingVertical: SPACE.xs,
  },
  filterChip: {
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterChipActive: {
    backgroundColor: COLORS.surfaceDark,
    borderColor: COLORS.surfaceDark,
  },
  filterChipText: {
    ...TYPE.label,
  },
  filterChipTextActive: {
    color: COLORS.inkOnDark,
  },
  urgentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.xs,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
  },
  urgentChipText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500",
    color: COLORS.amberInk,
  },
  // Main Body
  body: {
    paddingHorizontal: SPACE.xl,
    paddingTop: SPACE.xxl,
    gap: SPACE.xxl,
  },
  section: {
    gap: SPACE.md,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionTitle: {
    ...TYPE.heading,
  },
  sectionLink: {
    ...TYPE.label,
    color: COLORS.inkMuted,
  },
  // Approval Notice
  approvalBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
    backgroundColor: COLORS.amberBg,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: SPACE.lg,
  },
  approvalTitle: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "600",
    color: COLORS.amberInk,
  },
  approvalText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: COLORS.amberInk,
    opacity: 0.85,
  },
  // Featured Carousel Cards (outer 24, padding 20 -> nested circles/buttons)
  carouselRow: {
    gap: SPACE.md,
    paddingRight: SPACE.xs,
    paddingBottom: SPACE.xs,
  },
  featureCard: {
    width: 192,
    minHeight: 224,
    borderRadius: RADII.xl,
    padding: SPACE.xl,
    justifyContent: "space-between",
  },
  featureCardDark: {
    backgroundColor: COLORS.surfaceDark,
    ...DARK_SHADOW,
  },
  featureCardLight: {
    backgroundColor: COLORS.surfaceTint,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  featureIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  featureIconBadgeLight: {
    backgroundColor: COLORS.surface,
  },
  featureIconBadgeDark: {
    backgroundColor: COLORS.surfaceDark,
  },
  featureTextBlock: {
    gap: SPACE.xs,
    marginTop: SPACE.lg,
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
  featureTitleLight: {
    color: COLORS.inkOnDark,
  },
  featureTitleDark: {
    color: COLORS.ink,
  },
  featureDesc: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "400",
  },
  featureDescLight: {
    color: COLORS.inkOnDarkMuted,
  },
  featureDescDark: {
    color: COLORS.inkSecondary,
  },
  featureFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: SPACE.lg,
  },
  featureMetaLight: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.inkOnDarkMuted,
  },
  featureMetaDark: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.inkMuted,
  },
  featureArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  featureArrowLight: {
    backgroundColor: COLORS.surface,
  },
  featureArrowDark: {
    backgroundColor: COLORS.surfaceDark,
  },
  // Task List
  taskList: {
    gap: SPACE.sm,
  },
  taskRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    ...SOFT_SHADOW,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.ink,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surface,
  },
  checkboxChecked: {
    backgroundColor: COLORS.surfaceDark,
    borderColor: COLORS.surfaceDark,
  },
  taskTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    color: COLORS.ink,
  },
  taskTitleDone: {
    color: COLORS.inkMuted,
    textDecorationLine: "line-through",
  },
  taskSub: {
    ...TYPE.meta,
  },
  taskDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginLeft: SPACE.xs,
  },
  // Care Circle
  memberCard: {
    width: 160,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.lg,
    gap: SPACE.md,
    ...SOFT_SHADOW,
  },
  memberTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.avatarNeutral,
    alignItems: "center",
    justifyContent: "center",
  },
  memberAvatarText: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.ink,
  },
  memberName: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "500",
    color: COLORS.ink,
  },
  memberRole: {
    ...TYPE.meta,
  },
  memberConsent: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    color: COLORS.inkSecondary,
    ...TYPE.numeric,
  },
  // Tactile Feedback
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.99 }],
  },
  pressedCard: {
    transform: [{ scale: 0.98 }],
  },
  // States
  centerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 64,
    gap: SPACE.md,
  },
  stateText: {
    ...TYPE.bodyMuted,
  },
  errorWrap: {
    padding: SPACE.xl,
  },
  errorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.xl,
    gap: SPACE.sm,
    ...SOFT_SHADOW,
  },
  errorTitle: {
    ...TYPE.title,
    fontWeight: "600",
  },
  errorBody: {
    ...TYPE.bodyMuted,
  },
  darkBtn: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.sm,
    paddingVertical: SPACE.md,
    alignItems: "center",
    marginTop: SPACE.xs,
  },
  darkBtnText: {
    color: COLORS.inkOnDark,
    fontSize: 14,
    fontWeight: "500",
  },
  emptyCard: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.md,
    padding: SPACE.xl,
    alignItems: "center",
  },
  emptyText: {
    ...TYPE.bodyMuted,
    textAlign: "center",
  },
});
