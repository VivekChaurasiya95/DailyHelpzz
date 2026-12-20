import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronRight, KeyRound, Share2, ShieldCheck } from "lucide-react-native";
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
import { ScreenHeader, safeHaptic } from "@/components/PremiumUI";
import { WavePattern } from "@/components/WavePattern";

interface MemberItem {
  id: string;
  displayName: string;
  relationshipLabel: string;
  preferredContactMethod: string;
  consents: Array<{ id: string; scope: string; status: string }>;
}

interface MembershipItem {
  id: string;
  userId: string;
  role: "OWNER" | "COORDINATOR" | "CAREGIVER" | "MEMBER";
  user: {
    id: string;
    displayName: string;
    email: string;
  };
}

const ROLE_OPTIONS: Array<"OWNER" | "COORDINATOR" | "CAREGIVER" | "MEMBER"> = [
  "OWNER",
  "COORDINATOR",
  "CAREGIVER",
  "MEMBER",
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function FamilyTab() {
  const { persona, familyId, setFamilyId } = usePersona();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [memberships, setMemberships] = useState<MembershipItem[]>([]);
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [familyName, setFamilyName] = useState<string>("Your Family");
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [roleUpdatingId, setRoleUpdatingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id || !familyId) {
      setMembers([]);
      setMemberships([]);
      setInviteCode(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [membersRes, familyRes] = await Promise.all([
        apiFetch<{ members: MemberItem[] }>(
          `/api/families/${familyId}/members`,
          persona.id
        ),
        apiFetch<{
          id?: string;
          name?: string;
          inviteCode?: string | null;
          memberships?: MembershipItem[];
          family?: {
            id: string;
            name: string;
            inviteCode?: string | null;
            memberships?: MembershipItem[];
          };
        }>(`/api/families/${familyId}`, persona.id),
      ]);
      const fam = familyRes.family ?? familyRes;
      setMembers(membersRes.members ?? []);
      setFamilyName(fam?.name ?? "Your Family");
      setInviteCode(fam?.inviteCode ?? null);
      setMemberships(fam?.memberships ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load members");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [persona.id, familyId]);

  useEffect(() => {
    setLoading(true);
    void load();
  }, [load]);

  const myMembership = memberships.find((m) => m.userId === persona.id);
  const isOwner = myMembership?.role === "OWNER";

  const handleShareInvite = async () => {
    if (!inviteCode) return;
    safeHaptic();
    try {
      await Share.share({
        message: `Join "${familyName}" on DailyHelpz using invite code: ${inviteCode}`,
      });
    } catch {
      // User cancelled share
    }
  };

  const handleJoinByCode = async () => {
    if (!persona.id || !joinCode.trim()) return;
    setJoining(true);
    safeHaptic();
    try {
      const res = await apiFetch<{
        family: { id: string; name: string };
      }>("/api/families/join", persona.id, {
        method: "POST",
        body: JSON.stringify({ inviteCode: joinCode.trim().toUpperCase() }),
      });
      setJoinCode("");
      setFamilyId(res.family.id);
      Alert.alert("Joined Family", `You are now a member of ${res.family.name}.`);
    } catch (err) {
      Alert.alert(
        "Could Not Join",
        err instanceof Error ? err.message : "Invalid invite code"
      );
    } finally {
      setJoining(false);
    }
  };

  const handleUpdateRole = async (
    membershipId: string,
    role: "OWNER" | "COORDINATOR" | "CAREGIVER" | "MEMBER"
  ) => {
    if (!persona.id || !familyId) return;
    setRoleUpdatingId(membershipId);
    safeHaptic();
    try {
      await apiFetch(
        `/api/families/${familyId}/members/${membershipId}/role`,
        persona.id,
        {
          method: "PATCH",
          body: JSON.stringify({ role }),
        }
      );
      await load();
    } catch (err) {
      Alert.alert(
        "Role Update Failed",
        err instanceof Error ? err.message : "Could not update role"
      );
    } finally {
      setRoleUpdatingId(null);
    }
  };

  const totalActiveConsents = members.reduce(
    (sum, m) => sum + m.consents.filter((c) => c.status === "GRANTED").length,
    0
  );

  return (
    <View style={[styles.screen, { paddingTop: Math.max(insets.top, SPACE.sm) }]}>
      <StatusBar style="dark" />
      <ScreenHeader eyebrow="Permissions and privacy" title="Family" />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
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
        <View style={styles.summaryCard}>
          <WavePattern variant="card" opacity={0.08} />
          <View style={styles.summaryTop}>
            <View style={styles.summaryIconWrap}>
              <ShieldCheck
                size={18}
                color={COLORS.ink}
                strokeWidth={ICON_STROKE}
              />
            </View>
            <Text style={styles.summaryBadge}>Consent-first</Text>
          </View>
          <Text style={styles.summaryTitle}>
            {familyName} · {members.length} member
            {members.length === 1 ? "" : "s"}
          </Text>
          <Text style={styles.summarySub}>
            {totalActiveConsents} active scoped permission
            {totalActiveConsents === 1 ? "" : "s"} across your circle.
          </Text>
          {inviteCode && (
            <View style={styles.inviteRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inviteLabel}>FAMILY INVITE CODE</Text>
                <Text style={styles.inviteCodeText}>{inviteCode}</Text>
              </View>
              <Pressable onPress={handleShareInvite} style={styles.shareBtn}>
                <Share2 size={14} color={COLORS.ink} strokeWidth={ICON_STROKE} />
                <Text style={styles.shareBtnText}>Share</Text>
              </Pressable>
            </View>
          )}
        </View>

        {persona.id ? (
          <View style={styles.card}>
            <View style={styles.rowTop}>
              <KeyRound size={16} color={COLORS.ink} strokeWidth={ICON_STROKE} />
              <Text style={styles.name}>Join a Family by Invite Code</Text>
            </View>
            <View style={styles.joinRow}>
              <TextInput
                value={joinCode}
                onChangeText={setJoinCode}
                placeholder="Enter code (e.g. DHZ-482910)"
                autoCapitalize="characters"
                style={styles.joinInput}
              />
              <Pressable
                onPress={handleJoinByCode}
                disabled={joining || !joinCode.trim()}
                style={[
                  styles.darkBtn,
                  (joining || !joinCode.trim()) && { opacity: 0.5 },
                ]}
              >
                <Text style={styles.darkBtnText}>
                  {joining ? "Joining..." : "Join"}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {isOwner && memberships.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.name}>Owner Access Controls</Text>
            <Text style={styles.role}>
              Promote another member to Owner or adjust family permissions.
            </Text>
            {memberships.map((ms) => (
              <View key={ms.id} style={styles.memberRoleRow}>
                <View style={{ marginBottom: 6 }}>
                  <Text style={styles.memberRoleName}>
                    {ms.user.displayName}
                    {ms.userId === persona.id ? " (You)" : ""}
                  </Text>
                  <Text style={styles.contact}>Current: {ms.role}</Text>
                </View>
                <View style={styles.roleChipRow}>
                  {ROLE_OPTIONS.map((r) => {
                    const active = ms.role === r;
                    return (
                      <Pressable
                        key={r}
                        disabled={roleUpdatingId === ms.id || active}
                        onPress={() => handleUpdateRole(ms.id, r)}
                        style={[
                          styles.roleChip,
                          active && styles.roleChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.roleChipText,
                            active && styles.roleChipTextActive,
                          ]}
                        >
                          {r}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}

        {loading ? (
          <ActivityIndicator
            color={COLORS.surfaceDark}
            style={{ marginTop: SPACE.xxl }}
          />
        ) : error ? (
          <View style={styles.card}>
            <Text style={{ fontSize: 13, color: COLORS.roseInk }}>{error}</Text>
            <Pressable
              onPress={() => {
                setLoading(true);
                void load();
              }}
              style={styles.darkBtn}
            >
              <Text style={styles.darkBtnText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          members.map((m) => {
            const activeCount = m.consents.filter(
              (c) => c.status === "GRANTED"
            ).length;
            return (
              <Pressable
                key={m.id}
                onPress={() => {
                  safeHaptic();
                  router.push(`/family/${m.id}`);
                }}
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.rowTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                      {getInitials(m.displayName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.name}>{m.displayName}</Text>
                    <Text style={styles.role}>{m.relationshipLabel}</Text>
                  </View>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{activeCount} active</Text>
                  </View>
                </View>

                <View style={styles.footer}>
                  <Text style={styles.contact}>
                    Preferred: {m.preferredContactMethod}
                  </Text>
                  <View style={styles.manageRow}>
                    <Text style={styles.manageText}>Consents</Text>
                    <ChevronRight
                      size={14}
                      color={COLORS.inkSecondary}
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
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  container: {
    paddingHorizontal: SPACE.xl,
    gap: SPACE.md,
    paddingBottom: SPACE.section,
  },
  summaryCard: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.xl,
    padding: SPACE.xl,
    gap: SPACE.sm,
    overflow: "hidden",
    marginBottom: SPACE.xs,
    ...DARK_SHADOW,
  },
  summaryTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACE.xs,
  },
  summaryIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryBadge: {
    fontSize: 11,
    fontWeight: "500",
    color: COLORS.inkOnDarkMuted,
    backgroundColor: "rgba(250, 249, 246, 0.1)",
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADII.pill,
  },
  summaryTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "600",
    color: COLORS.inkOnDark,
    letterSpacing: -0.3,
    ...TYPE.numeric,
  },
  summarySub: {
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "400",
    color: COLORS.inkOnDarkMuted,
    ...TYPE.numeric,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.lg,
    gap: SPACE.md,
    ...SOFT_SHADOW,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACE.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.avatarNeutral,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 13, fontWeight: "500", color: COLORS.ink },
  name: { ...TYPE.title },
  role: { ...TYPE.meta },
  badge: {
    backgroundColor: COLORS.surfaceTint,
    paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs,
    borderRadius: RADII.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "500",
    color: COLORS.inkSecondary,
    ...TYPE.numeric,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: SPACE.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  contact: { ...TYPE.meta },
  manageRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  manageText: { ...TYPE.label, color: COLORS.ink },
  darkBtn: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.sm,
  },
  darkBtnText: { fontSize: 12, fontWeight: "500", color: COLORS.inkOnDark },
  inviteRow: {
    marginTop: SPACE.sm,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(250, 249, 246, 0.12)",
    borderRadius: RADII.md,
    padding: SPACE.md,
    gap: SPACE.md,
  },
  inviteLabel: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.7,
    color: COLORS.inkOnDarkMuted,
  },
  inviteCodeText: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: COLORS.inkOnDark,
    marginTop: 2,
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs + 2,
  },
  shareBtnText: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  joinRow: { flexDirection: "row", alignItems: "center", gap: SPACE.sm },
  joinInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.xs + 2,
    fontSize: 13,
    color: COLORS.ink,
    backgroundColor: COLORS.surfaceMuted,
  },
  memberRoleRow: {
    paddingTop: SPACE.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
  },
  memberRoleName: { fontSize: 13, fontWeight: "600", color: COLORS.ink },
  roleChipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  roleChipActive: {
    backgroundColor: COLORS.surfaceDark,
    borderColor: COLORS.surfaceDark,
  },
  roleChipText: { fontSize: 10, fontWeight: "600", color: COLORS.inkSecondary },
  roleChipTextActive: { color: COLORS.inkOnDark },
});
