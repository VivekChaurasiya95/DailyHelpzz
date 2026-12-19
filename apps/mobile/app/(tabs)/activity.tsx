import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, SlidersHorizontal } from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import {
  COLORS,
  DARK_SHADOW,
  ICON_STROKE,
  RADII,
  SOFT_SHADOW,
  SPACE,
  TYPE,
} from "@/theme";
import { ProfileAvatarButton, safeHaptic } from "@/components/PremiumUI";
import { WavePattern } from "@/components/WavePattern";

interface ActivityItem {
  id: string;
  eventType: string;
  summary: string;
  createdAt: string;
  actor: { displayName: string } | null;
}

interface RequestOption {
  id: string;
  normalizedSummary: string | null;
  originalMessage: string;
}

interface WeekDayItem {
  key: string;
  date: Date;
  dayNum: string;
  weekdayShort: string;
  weekdayLong: string;
  fullLabel: string;
  isToday: boolean;
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const AVATAR_TONES = [
  COLORS.avatarNeutral,
  COLORS.avatarWarm,
  COLORS.avatarSage,
];

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildWeekDays(center: Date): WeekDayItem[] {
  const todayKey = toDateKey(center);
  const items: WeekDayItem[] = [];
  for (let offset = -3; offset <= 3; offset++) {
    const d = new Date(center);
    d.setDate(center.getDate() + offset);
    const key = toDateKey(d);
    items.push({
      key,
      date: d,
      dayNum: String(d.getDate()),
      weekdayShort: WEEKDAY_SHORT[d.getDay()],
      weekdayLong: WEEKDAY_LONG[d.getDay()],
      fullLabel: `${MONTH_NAMES[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`,
      isToday: key === todayKey,
    });
  }
  return items;
}

function formatEventTitle(eventType: string): string {
  const map: Record<string, string> = {
    REQUEST_CREATED: "New request",
    PLAN_GENERATED: "Plan ready",
    PLAN_APPROVED: "Plan approved",
    PLAN_REJECTED: "Plan declined",
    TASK_CLAIMED: "Task claimed",
    TASK_REASSIGNED: "Backup assigned",
    TASK_COMPLETED: "Task completed",
    CONSENT_GRANTED: "Consent granted",
    CONSENT_REVOKED: "Consent revoked",
    EMERGENCY_SIMULATED: "Urgent demo",
    CHECK_IN_LOGGED: "Routine check-in",
    COMMENT_POSTED: "Care note",
    REQUEST_CANCELLED: "Request cancelled",
  };
  if (map[eventType]) return map[eventType];
  return eventType
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase());
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function ActivityTab() {
  const { persona, familyId } = usePersona();
  const insets = useSafeAreaInsets();

  const weekDays = useMemo(() => buildWeekDays(new Date()), []);
  const todayKey = useMemo(() => toDateKey(new Date()), []);

  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayKey);
  const [strictDateFilter, setStrictDateFilter] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [events, setEvents] = useState<ActivityItem[]>([]);
  const [requests, setRequests] = useState<RequestOption[]>([]);
  const [members, setMembers] = useState<Array<{ id: string; displayName: string; userId?: string | null }>>([]);
  const [memberFilter, setMemberFilter] = useState("");
  const [requestFilter, setRequestFilter] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedDay =
    weekDays.find((d) => d.key === selectedDayKey) ?? weekDays[3];

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id || !familyId) {
      setEvents([]);
      setRequests([]);
      setMembers([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const params = new URLSearchParams();
      if (memberFilter) params.set("memberUserId", memberFilter);
      if (requestFilter) params.set("requestId", requestFilter);
      const qs = params.toString() ? `?${params.toString()}` : "";
      const [activityRes, familyRes] = await Promise.all([
        apiFetch<{ events: ActivityItem[] }>(
          `/api/families/${familyId}/activity${qs}`,
          persona.id
        ),
        apiFetch<{ requests: RequestOption[]; profiles?: Array<{ id: string; displayName: string; userId?: string | null }> }>(
          `/api/families/${familyId}`,
          persona.id
        ),
      ]);
      setEvents(activityRes.events);
      setRequests(familyRes.requests);
      setMembers(familyRes.profiles ?? []);
      setActiveIndex(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load activity");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id, familyId, memberFilter, requestFilter]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const { displayedEvents, showingFallbackAll } = useMemo(() => {
    const matchesDay = events.filter(
      (ev) => toDateKey(new Date(ev.createdAt)) === selectedDayKey
    );
    if (strictDateFilter || matchesDay.length > 0) {
      return { displayedEvents: matchesDay, showingFallbackAll: false };
    }
    return { displayedEvents: events, showingFallbackAll: events.length > 0 };
  }, [events, selectedDayKey, strictDateFilter]);

  const activeFilterCount =
    (memberFilter ? 1 : 0) + (requestFilter ? 1 : 0);

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, SPACE.sm) }]}>
      <StatusBar style="dark" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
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
        {/* Light Editorial Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.dateEyebrow}>{selectedDay.fullLabel}</Text>
            <Text style={styles.headerTitle}>
              {selectedDay.isToday ? "Today" : selectedDay.weekdayLong}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => {
                safeHaptic();
                setFiltersOpen((v) => !v);
              }}
              accessibilityRole="button"
              accessibilityLabel="Toggle activity filters"
              style={({ pressed }) => [
                styles.iconBtn,
                (filtersOpen || activeFilterCount > 0) && styles.iconBtnActive,
                pressed && { transform: [{ scale: 0.94 }] },
              ]}
            >
              <SlidersHorizontal
                size={16}
                color={
                  filtersOpen || activeFilterCount > 0
                    ? COLORS.inkOnDark
                    : COLORS.ink
                }
                strokeWidth={ICON_STROKE}
              />
            </Pressable>
            <ProfileAvatarButton size={40} />
          </View>
        </View>

        {/* Horizontal 7-Day Date Strip */}
        <View style={styles.weekRow}>
          {weekDays.map((day) => {
            const active = day.key === selectedDayKey;
            return (
              <Pressable
                key={day.key}
                onPress={() => {
                  safeHaptic();
                  setSelectedDayKey(day.key);
                  setStrictDateFilter(!day.isToday);
                  setActiveIndex(0);
                }}
                style={({ pressed }) => [
                  styles.dayPill,
                  active && styles.dayPillActive,
                  pressed && !active && { opacity: 0.65 },
                ]}
              >
                <Text style={[styles.dayNum, active && styles.dayNumActive]}>
                  {day.dayNum}
                </Text>
                <Text
                  style={[styles.dayLabel, active && styles.dayLabelActive]}
                >
                  {day.weekdayShort}
                </Text>
                <View style={[styles.dayDot, { opacity: active ? 1 : 0 }]} />
              </Pressable>
            );
          })}
        </View>

        {/* Collapsible Filter Chips */}
        {filtersOpen && (
          <View style={styles.filtersBox}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              {[
                { label: "All", value: "" },
                ...members
                  .filter((m) => m.userId)
                  .map((m) => ({
                    label: m.displayName.split(" ")[0],
                    value: m.userId!,
                  })),
              ].map((opt) => {
                const active = memberFilter === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      safeHaptic();
                      setMemberFilter(opt.value);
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
            </ScrollView>

            {requests.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                <Pressable
                  onPress={() => {
                    safeHaptic();
                    setRequestFilter("");
                  }}
                  style={[
                    styles.filterChip,
                    requestFilter === "" && styles.filterChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      requestFilter === "" && styles.filterChipTextActive,
                    ]}
                  >
                    All requests
                  </Text>
                </Pressable>
                {requests.map((r) => {
                  const active = requestFilter === r.id;
                  const label = (r.normalizedSummary ?? r.originalMessage).slice(
                    0,
                    22
                  );
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => {
                        safeHaptic();
                        setRequestFilter(r.id);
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
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}

        {showingFallbackAll && (
          <Text style={styles.hintText}>Showing recent care-circle activity</Text>
        )}

        {/* Structured Vertical Timeline */}
        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={COLORS.surfaceDark} />
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              onPress={() => {
                setLoading(true);
                void load();
              }}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : displayedEvents.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No events on this day</Text>
            <Text style={styles.emptySub}>
              Select another date or return to recent care-circle activity.
            </Text>
            {strictDateFilter && events.length > 0 && (
              <Pressable
                onPress={() => {
                  safeHaptic();
                  setSelectedDayKey(todayKey);
                  setStrictDateFilter(false);
                }}
                style={styles.retryBtn}
              >
                <Text style={styles.retryBtnText}>Show recent activity</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.timeline}>
            {displayedEvents.map((ev, idx) => {
              const isHighlighted = idx === activeIndex;
              const isLast = idx === displayedEvents.length - 1;

              return (
                <View key={ev.id} style={styles.timelineItemRow}>
                  {/* Precision Timeline Rail */}
                  <View style={styles.railCol}>
                    <Pressable
                      onPress={() => {
                        safeHaptic();
                        setActiveIndex(idx);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={[
                        styles.nodeOuter,
                        isHighlighted && styles.nodeOuterActive,
                      ]}
                    >
                      {isHighlighted && <View style={styles.nodeInner} />}
                    </Pressable>
                    {!isLast && <View style={styles.railLine} />}
                  </View>

                  {/* Right Content Card */}
                  <View style={styles.cardCol}>
                    {isHighlighted ? (
                      <Pressable
                        onPress={() => safeHaptic()}
                        style={({ pressed }) => [
                          styles.activeCard,
                          pressed && styles.pressedCard,
                        ]}
                      >
                        <WavePattern variant="card" opacity={0.08} />
                        <View style={styles.cardTopRow}>
                          <Text style={styles.activeTitle} numberOfLines={1}>
                            {formatEventTitle(ev.eventType)}
                          </Text>
                          <Text style={styles.activeTime}>
                            {formatTime(ev.createdAt)}
                          </Text>
                        </View>
                        <Text style={styles.activeDesc} numberOfLines={2}>
                          {ev.summary}
                        </Text>

                        <View style={styles.activeBottom}>
                          <View style={styles.avatarStack}>
                            {members.slice(0, 4).map((member, mIdx) => (
                              <View
                                key={member.id}
                                style={[
                                  styles.stackAvatar,
                                  {
                                    backgroundColor:
                                      AVATAR_TONES[mIdx % AVATAR_TONES.length],
                                    marginLeft: mIdx === 0 ? 0 : -8,
                                    zIndex: members.length - mIdx,
                                  },
                                ]}
                              >
                                <Text style={styles.stackAvatarText}>
                                  {member.displayName.slice(0, 2).toUpperCase()}
                                </Text>
                              </View>
                            ))}
                          </View>

                          <View style={styles.activeCheckBtn}>
                            <Check
                              size={16}
                              color={COLORS.ink}
                              strokeWidth={2}
                            />
                          </View>
                        </View>
                      </Pressable>
                    ) : (
                      <Pressable
                        onPress={() => {
                          safeHaptic();
                          setActiveIndex(idx);
                        }}
                        style={({ pressed }) => [
                          styles.lightItem,
                          pressed && { opacity: 0.65 },
                        ]}
                      >
                        <View style={styles.cardTopRow}>
                          <Text style={styles.lightTitle} numberOfLines={1}>
                            {formatEventTitle(ev.eventType)}
                          </Text>
                          <Text style={styles.lightTime}>
                            {formatTime(ev.createdAt)}
                          </Text>
                        </View>
                        <Text style={styles.lightDesc} numberOfLines={2}>
                          {ev.summary}
                        </Text>
                        <Text style={styles.lightActor}>
                          {ev.actor?.displayName ?? "System"}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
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
    paddingHorizontal: SPACE.xl,
    paddingBottom: SPACE.section,
  },
  // Top Header
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: SPACE.md,
    paddingBottom: SPACE.xl,
  },
  dateEyebrow: {
    ...TYPE.meta,
    ...TYPE.numeric,
  },
  headerTitle: {
    ...TYPE.display,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBtnActive: {
    backgroundColor: COLORS.surfaceDark,
    borderColor: COLORS.surfaceDark,
  },
  // 7-day Week Strip
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACE.xxl,
  },
  dayPill: {
    flex: 1,
    alignItems: "center",
    paddingVertical: SPACE.md,
    borderRadius: RADII.xl,
    gap: SPACE.xs,
  },
  dayPillActive: {
    backgroundColor: COLORS.surfaceDark,
    paddingVertical: SPACE.lg,
    ...DARK_SHADOW,
  },
  dayNum: {
    fontSize: 13,
    lineHeight: 16,
    fontWeight: "500",
    color: COLORS.inkMuted,
    ...TYPE.numeric,
  },
  dayNumActive: {
    color: COLORS.inkOnDark,
    fontWeight: "600",
  },
  dayLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: COLORS.inkMuted,
  },
  dayLabelActive: {
    color: COLORS.inkOnDarkMuted,
  },
  dayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.inkOnDark,
    marginTop: 2,
  },
  // Collapsible Filters
  filtersBox: {
    gap: SPACE.sm,
    marginBottom: SPACE.lg,
  },
  filterChipsRow: {
    flexDirection: "row",
    gap: SPACE.sm,
  },
  filterChip: {
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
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
  hintText: {
    ...TYPE.meta,
    marginBottom: SPACE.md,
  },
  // Vertical Timeline
  timeline: {
    gap: 0,
  },
  timelineItemRow: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  railCol: {
    width: 24,
    alignItems: "center",
    paddingTop: SPACE.xs,
  },
  nodeOuter: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  nodeOuterActive: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.surfaceDark,
    backgroundColor: COLORS.bg,
  },
  nodeInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.surfaceDark,
  },
  railLine: {
    width: 1,
    flex: 1,
    backgroundColor: COLORS.borderStrong,
    marginVertical: SPACE.sm,
  },
  cardCol: {
    flex: 1,
    paddingLeft: SPACE.md,
    paddingBottom: SPACE.xl,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACE.md,
  },
  // Highlighted Dark Card (outer 24, padding 20)
  activeCard: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.xl,
    padding: SPACE.xl,
    gap: SPACE.sm,
    overflow: "hidden",
    ...DARK_SHADOW,
  },
  pressedCard: {
    transform: [{ scale: 0.985 }],
  },
  activeTitle: {
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600",
    color: COLORS.inkOnDark,
    letterSpacing: -0.2,
  },
  activeTime: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "400",
    color: COLORS.inkOnDarkMuted,
    ...TYPE.numeric,
  },
  activeDesc: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "400",
    color: COLORS.inkOnDarkMuted,
  },
  activeBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: SPACE.sm,
  },
  avatarStack: {
    flexDirection: "row",
    alignItems: "center",
  },
  stackAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: COLORS.surfaceDark,
    alignItems: "center",
    justifyContent: "center",
  },
  stackAvatarText: {
    fontSize: 10,
    fontWeight: "600",
    color: COLORS.ink,
  },
  activeCheckBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.xs,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  // Light Timeline Item
  lightItem: {
    paddingVertical: 2,
    paddingHorizontal: SPACE.xs,
    gap: SPACE.xs,
  },
  lightTitle: {
    flex: 1,
    ...TYPE.title,
    fontWeight: "500",
  },
  lightTime: {
    ...TYPE.meta,
    ...TYPE.numeric,
  },
  lightDesc: {
    ...TYPE.bodyMuted,
  },
  lightActor: {
    ...TYPE.caption,
    color: COLORS.inkSecondary,
    marginTop: 2,
  },
  // States
  centerState: {
    paddingVertical: 56,
    alignItems: "center",
  },
  errorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.xl,
    gap: SPACE.md,
    ...SOFT_SHADOW,
  },
  errorText: {
    fontSize: 13,
    color: COLORS.roseInk,
  },
  emptyCard: {
    backgroundColor: COLORS.bgSoft,
    borderRadius: RADII.lg,
    padding: SPACE.xxl,
    alignItems: "center",
    gap: SPACE.sm,
  },
  emptyTitle: {
    ...TYPE.title,
  },
  emptySub: {
    ...TYPE.bodyMuted,
    textAlign: "center",
  },
  retryBtn: {
    alignSelf: "center",
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
    marginTop: SPACE.xs,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.inkOnDark,
  },
});
