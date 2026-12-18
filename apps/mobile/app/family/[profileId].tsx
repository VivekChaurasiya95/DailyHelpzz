import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";
import { ShieldAlert, ShieldCheck } from "lucide-react-native";
import { DEMO_USERS } from "@dailyhelpz/shared";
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
  }>;
}

const SCOPES = [
  {
    scope: "ASSISTANCE_NOTES",
    purpose:
      "Allow coordinator and planner to read scheduling and accessibility preferences.",
  },
  {
    scope: "CONTACT_COORDINATION",
    purpose: "Allow DailyHelpz to notify the family coordinator after approval.",
  },
  {
    scope: "LOCATION_SHARE",
    purpose:
      "Share approximate pickup neighborhood during an approved transport or urgent simulation.",
  },
];

export default function MemberDetailScreen() {
  const { profileId } = useLocalSearchParams<{ profileId: string }>();
  const { persona } = usePersona();
  const [data, setData] = useState<ProfileConsents | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<ProfileConsents>(
        `/api/profiles/${profileId}/consents`,
        persona.id
      );
      setData(res);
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
    purpose: string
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
        await apiFetch(`/api/profiles/${profileId}/consents`, persona.id, {
          method: "POST",
          body: JSON.stringify({
            granteeUserId: DEMO_USERS.AARAV,
            scope,
            purpose,
          }),
        });
      }
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const { profile, consents } = data;
  const hasContext = Boolean(
    profile.assistanceNotes ||
      profile.preferredClinicLabel ||
      profile.accessibilityNeeds ||
      profile.preferredTimeWindow
  );

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Text style={styles.name}>{profile.displayName}</Text>
        <Text style={styles.sub}>
          {profile.relationshipLabel} · {profile.preferredContactMethod}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.sectionLabel}>CONSENTED CARE CONTEXT</Text>
        {hasContext ? (
          <View style={styles.contextBox}>
            {profile.preferredClinicLabel && (
              <Text style={styles.contextText}>
                Preferred clinic:{" "}
                <Text style={{ fontWeight: "700" }}>
                  {profile.preferredClinicLabel}
                </Text>
              </Text>
            )}
            {profile.preferredTimeWindow && (
              <Text style={styles.contextText}>
                Preferred window:{" "}
                <Text style={{ fontWeight: "700" }}>
                  {profile.preferredTimeWindow}
                </Text>
              </Text>
            )}
            {profile.accessibilityNeeds && (
              <Text style={styles.contextText}>
                Accessibility:{" "}
                <Text style={{ fontWeight: "700" }}>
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
              Hidden — ASSISTANCE_NOTES consent is not currently granted.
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
                  <Text style={styles.scopeName}>{item.scope}</Text>
                </View>
                <StatusPill status={active ? "GRANTED" : "REVOKED"} />
              </View>
              <Text style={styles.scopePurpose}>{item.purpose}</Text>
              <TouchableOpacity
                disabled={busy}
                onPress={() =>
                  toggleConsent(active?.id, item.scope, item.purpose)
                }
                style={active ? styles.revokeBtn : styles.grantBtn}
              >
                <Text
                  style={active ? styles.revokeBtnText : styles.grantBtnText}
                >
                  {active ? "Revoke Permission" : "Grant Permission"}
                </Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  name: { fontSize: 20, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.inkMuted },
  divider: { height: 1, backgroundColor: "#F1EDE4", marginVertical: 4 },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.inkMuted,
    letterSpacing: 0.6,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: COLORS.ink },
  contextBox: {
    backgroundColor: COLORS.surfaceTint,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  contextText: { fontSize: 13, color: COLORS.ink },
  notesText: {
    fontSize: 12,
    color: COLORS.inkSecondary,
    paddingTop: 6,
    borderTopWidth: 1,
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
  hiddenText: { flex: 1, fontSize: 12, color: COLORS.amberInk, fontWeight: "600" },
  scopeCard: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  scopeName: { fontSize: 12, fontWeight: "700", color: COLORS.ink },
  scopePurpose: { fontSize: 12, color: COLORS.inkSecondary, lineHeight: 17 },
  revokeBtn: {
    backgroundColor: COLORS.roseBg,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  revokeBtnText: { fontSize: 12, fontWeight: "700", color: COLORS.roseInk },
  grantBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  grantBtnText: { fontSize: 12, fontWeight: "700", color: "#FFFFFF" },
});

