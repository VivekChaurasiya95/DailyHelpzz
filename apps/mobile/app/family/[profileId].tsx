import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { ShieldAlert, ShieldCheck } from "lucide-react-native";
import {
  CONSENT_SCOPE_DEFINITIONS,
  formatDisplayLabel,
} from "@dailyhelpz/shared";
import { apiFetch, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic, StatusPill } from "@/components/PremiumUI";

interface ProfileConsents {
  profile: {
    id: string;
    displayName: string;
    relationshipLabel: string;
    preferredContactMethod: string;
    assistanceNotes: string | null;
    preferredClinicLabel: string | null;
    accessibilityNeeds: string | null;
    preferredTimeWindow: string | null;
  };
  consents: Array<{
    id: string;
    scope: string;
    purpose: string;
    status: string;
    expiresAt?: string | null;
  }>;
}

interface RoutineCheckIn {
  id: string;
  label: string;
  status: string;
  createdAt: string;
  recordedByUser: { displayName: string };
}

const SCOPES = CONSENT_SCOPE_DEFINITIONS;

export default function MemberDetailScreen() {
  const { profileId } = useLocalSearchParams<{ profileId: string }>();
  const { persona } = usePersona();
  const [data, setData] = useState<ProfileConsents | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [preferredContactMethod, setPreferredContactMethod] = useState("");
  const [preferredClinicLabel, setPreferredClinicLabel] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] = useState("");
  const [accessibilityNeeds, setAccessibilityNeeds] = useState("");
  const [assistanceNotes, setAssistanceNotes] = useState("");
  const [checkIns, setCheckIns] = useState<RoutineCheckIn[]>([]);
  const [checkInsHidden, setCheckInsHidden] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    if (!persona.id) {
      setData(null);
      setLoading(false);
      return;
    }
    try {
      const [res, ciRes] = await Promise.all([
        apiFetch<ProfileConsents>(
          `/api/profiles/${profileId}/consents`,
          persona.id
        ),
        apiFetch<{ checkIns: RoutineCheckIn[]; consentHidden: boolean }>(
          `/api/profiles/${profileId}/check-ins`,
          persona.id
        ),
      ]);
      setData(res);
      setCheckIns(ciRes.checkIns);
      setCheckInsHidden(ciRes.consentHidden);
      setPreferredContactMethod(res.profile.preferredContactMethod);
      setPreferredClinicLabel(res.profile.preferredClinicLabel ?? "");
      setPreferredTimeWindow(res.profile.preferredTimeWindow ?? "");
      setAccessibilityNeeds(res.profile.accessibilityNeeds ?? "");
      setAssistanceNotes(res.profile.assistanceNotes ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, [profileId, persona.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleConsent = async (
    activeId: string | undefined,
    scope: string,
    purpose: string,
    hours?: number
  ) => {
    safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(true);
    try {
      if (activeId) {
        await apiFetch(`/api/consents/${activeId}/revoke`, persona.id, {
          method: "POST",
          body: "{}",
        });
      } else {
        const expiresAt = hours
          ? new Date(Date.now() + hours * 60 * 60 * 1000).toISOString()
          : undefined;
        await apiFetch(`/api/profiles/${profileId}/consents`, persona.id, {
          method: "POST",
          body: JSON.stringify({
            granteeUserId: persona.id,
            scope,
            purpose,
            ...(expiresAt ? { expiresAt } : {}),
          }),
        });
      }
      await load();
    } finally {
      setBusy(false);
    }
  };

  const saveProfile = async (hasNotesConsent: boolean) => {
    safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/api/profiles/${profileId}`, persona.id, {
        method: "PATCH",
        body: JSON.stringify({
          preferredContactMethod,
          ...(hasNotesConsent
            ? {
                preferredClinicLabel: preferredClinicLabel.trim() || null,
                preferredTimeWindow: preferredTimeWindow.trim() || null,
                accessibilityNeeds: accessibilityNeeds.trim() || null,
                assistanceNotes: assistanceNotes.trim() || null,
              }
            : {}),
        }),
      });
      setEditing(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save preferences");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (error && !data) {
    return (
      <View style={[styles.center, { padding: 24, gap: 12 }]}>
        <Text style={{ fontSize: 14, color: COLORS.roseInk, textAlign: "center" }}>
          {error}
        </Text>
        <TouchableOpacity
          onPress={() => {
            setLoading(true);
            void load();
          }}
          style={[styles.grantBtn, { paddingHorizontal: 20 }]}
        >
          <Text style={styles.grantBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!data) return null;

  const { profile, consents } = data;
  const hasNotesConsent = consents.some(
    (c) => c.scope === "ASSISTANCE_NOTES" && c.status === "GRANTED"
  );
  const hasContext = Boolean(
    profile.assistanceNotes ||
      profile.preferredClinicLabel ||
      profile.accessibilityNeeds ||
      profile.preferredTimeWindow
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {error && (
        <View style={styles.hiddenBox}>
          <Text style={styles.hiddenText}>{error}</Text>
        </View>
      )}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{profile.displayName}</Text>
            <Text style={styles.sub}>
              {profile.relationshipLabel} · {profile.preferredContactMethod}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => setEditing((v) => !v)}
            style={styles.editBtn}
          >
            <Text style={styles.editBtnText}>
              {editing ? "Close" : "Edit"}
            </Text>
          </TouchableOpacity>
        </View>

        {editing && (
          <View style={styles.editBox}>
            <Text style={styles.inputLabel}>Preferred contact method</Text>
            <TextInput
              value={preferredContactMethod}
              onChangeText={setPreferredContactMethod}
              style={styles.input}
            />
            {hasNotesConsent && (
              <>
                <Text style={styles.inputLabel}>Preferred clinic</Text>
                <TextInput
                  value={preferredClinicLabel}
                  onChangeText={setPreferredClinicLabel}
                  style={styles.input}
                />
                <Text style={styles.inputLabel}>Preferred time window</Text>
                <TextInput
                  value={preferredTimeWindow}
                  onChangeText={setPreferredTimeWindow}
                  style={styles.input}
                />
                <Text style={styles.inputLabel}>Accessibility needs</Text>
                <TextInput
                  value={accessibilityNeeds}
                  onChangeText={setAccessibilityNeeds}
                  style={styles.input}
                />
                <Text style={styles.inputLabel}>Assistance notes</Text>
                <TextInput
                  value={assistanceNotes}
                  onChangeText={setAssistanceNotes}
                  multiline
                  style={[styles.input, { minHeight: 60 }]}
                />
              </>
            )}
            <TouchableOpacity
              disabled={busy}
              onPress={() => saveProfile(hasNotesConsent)}
              style={styles.grantBtn}
            >
              <Text style={styles.grantBtnText}>
                {busy ? "Saving..." : "Save Preferences"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.divider} />

        <Text style={styles.sectionLabel}>Consented care context</Text>
        {hasContext ? (
          <View style={styles.contextBox}>
            {profile.preferredClinicLabel && (
              <Text style={styles.contextText}>
                Preferred clinic:{" "}
                <Text style={{ fontWeight: "600" }}>
                  {profile.preferredClinicLabel}
                </Text>
              </Text>
            )}
            {profile.preferredTimeWindow && (
              <Text style={styles.contextText}>
                Preferred window:{" "}
                <Text style={{ fontWeight: "600" }}>
                  {profile.preferredTimeWindow}
                </Text>
              </Text>
            )}
            {profile.accessibilityNeeds && (
              <Text style={styles.contextText}>
                Accessibility:{" "}
                <Text style={{ fontWeight: "600" }}>
                  {profile.accessibilityNeeds}
                </Text>
              </Text>
            )}
            {profile.assistanceNotes && (
              <Text style={styles.notesText}>{profile.assistanceNotes}</Text>
            )}
          </View>
        ) : (
          <View style={styles.hiddenBox}>
            <ShieldAlert size={16} color={COLORS.amberInk} />
            <Text style={styles.hiddenText}>
              Hidden — Assistance notes permission is not currently granted.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Scoped Permissions</Text>
        {SCOPES.map((item) => {
          const active = consents.find(
            (c) => c.scope === item.scope && c.status === "GRANTED"
          );
          return (
            <View key={item.scope} style={styles.scopeCard}>
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <ShieldCheck
                    size={15}
                    color={active ? COLORS.primary : COLORS.inkMuted}
                  />
                  <Text style={styles.scopeName}>
                    {formatDisplayLabel(item.scope)}
                  </Text>
                </View>
                <StatusPill status={active ? "GRANTED" : "REVOKED"} />
              </View>
              <Text style={styles.scopePurpose}>{item.purpose}</Text>
              {active?.expiresAt && (
                <Text style={{ fontSize: 11, color: COLORS.primary, fontWeight: "600" }}>
                  Expires: {new Date(active.expiresAt).toLocaleString()}
                </Text>
              )}
              {active ? (
                <TouchableOpacity
                  disabled={busy}
                  onPress={() =>
                    toggleConsent(active.id, item.scope, item.purpose)
                  }
                  style={styles.revokeBtn}
                >
                  <Text style={styles.revokeBtnText}>Revoke Permission</Text>
                </TouchableOpacity>
              ) : (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity
                    disabled={busy}
                    onPress={() =>
                      toggleConsent(undefined, item.scope, item.purpose, 24)
                    }
                    style={[styles.editBtn, { flex: 1, alignItems: "center", paddingVertical: 9 }]}
                  >
                    <Text style={styles.editBtnText}>Grant 24h</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    disabled={busy}
                    onPress={() =>
                      toggleConsent(undefined, item.scope, item.purpose)
                    }
                    style={[styles.grantBtn, { flex: 1 }]}
                  >
                    <Text style={styles.grantBtnText}>Grant</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Daily Routine Check-ins</Text>
        <Text style={styles.scopePurpose}>
          Non-medical routine log gated by Assistance notes permission.
        </Text>
        {checkInsHidden ? (
          <View style={styles.hiddenBox}>
            <ShieldAlert size={16} color={COLORS.amberInk} />
            <Text style={styles.hiddenText}>
              Hidden — Assistance notes permission is required.
            </Text>
          </View>
        ) : (
          <>
            <TouchableOpacity
              disabled={busy}
              onPress={async () => {
                safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
                setBusy(true);
                try {
                  await apiFetch(
                    `/api/profiles/${profileId}/check-ins`,
                    persona.id,
                    {
                      method: "POST",
                      body: JSON.stringify({
                        label: "Morning routine completed",
                        status: "COMPLETED",
                      }),
                    }
                  );
                  await load();
                } finally {
                  setBusy(false);
                }
              }}
              style={styles.grantBtn}
            >
              <Text style={styles.grantBtnText}>
                + Log Morning Routine Check-in
              </Text>
            </TouchableOpacity>
            {checkIns.map((ci) => (
              <View key={ci.id} style={styles.scopeCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.scopeName}>{ci.label}</Text>
                  <StatusPill status={ci.status} />
                </View>
                <Text style={styles.sub}>
                  {ci.recordedByUser.displayName} ·{" "}
                  {new Date(ci.createdAt).toLocaleTimeString()}
                </Text>
              </View>
            ))}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 12,
    ...CARD_SHADOW,
  },
  name: { fontSize: 20, lineHeight: 26, fontWeight: "600", color: COLORS.ink, letterSpacing: -0.3 },
  sub: { fontSize: 13, color: COLORS.inkMuted },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.border, marginVertical: 4 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: COLORS.inkMuted,
  },
  sectionTitle: { fontSize: 16, lineHeight: 22, fontWeight: "600", color: COLORS.ink },
  contextBox: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  contextText: { fontSize: 13, color: COLORS.ink },
  notesText: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.borderTint,
  },
  hiddenBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.amberBg,
    borderRadius: 12,
    padding: 12,
  },
  hiddenText: { flex: 1, fontSize: 12, color: COLORS.amberInk, fontWeight: "500" },
  scopeCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    backgroundColor: COLORS.bg,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scopeName: { fontSize: 12, fontWeight: "600", color: COLORS.ink },
  scopePurpose: { fontSize: 12, color: COLORS.inkSecondary, lineHeight: 18 },
  revokeBtn: {
    backgroundColor: COLORS.roseBg,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  revokeBtnText: { fontSize: 12, fontWeight: "500", color: COLORS.roseInk },
  grantBtn: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  grantBtnText: { fontSize: 12, fontWeight: "500", color: COLORS.inkOnDark },
  editBtn: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
  },
  editBtnText: { fontSize: 12, fontWeight: "500", color: COLORS.ink },
  editBox: {
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.border,
    gap: 8,
  },
  inputLabel: { fontSize: 12, fontWeight: "500", color: COLORS.inkMuted },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.ink,
  },
});

