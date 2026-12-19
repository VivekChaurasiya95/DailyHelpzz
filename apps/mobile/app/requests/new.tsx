import React, { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Lock, Send } from "lucide-react-native";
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
import { safeHaptic } from "@/components/PremiumUI";

const CATEGORIES = [
  { value: "GENERAL_ASSISTANCE", label: "Auto-detect" },
  { value: "MEDICAL_VISIT_COORDINATION", label: "Clinic visit" },
  { value: "TRANSPORT_ASSISTANCE", label: "Transport" },
  { value: "HOUSEHOLD_HELP", label: "Household" },
] as const;

export default function NewRequestScreen() {
  const router = useRouter();
  const { persona, familyId } = usePersona();
  const [members, setMembers] = useState<Array<{ id: string; displayName: string; relationshipLabel: string }>>([]);
  const [requesterProfileId, setRequesterProfileId] = useState(
    persona.profileId || ""
  );

  React.useEffect(() => {
    if (!familyId || !persona.id) return;
    apiFetch<{ members: Array<{ id: string; displayName: string; relationshipLabel: string }> }>(
      `/api/families/${familyId}/members`,
      persona.id
    )
      .then((res) => {
        setMembers(res.members);
        if (!requesterProfileId && res.members[0]) {
          setRequesterProfileId(res.members[0].id);
        }
      })
      .catch(() => {});
  }, [familyId, persona.id]);
  const [category, setCategory] = useState<string>("GENERAL_ASSISTANCE");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (message.trim().length < 3) {
      setError("Please describe what help is needed.");
      return;
    }

    safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
    setSubmitting(true);
    setError(null);

    try {
      const created = await apiFetch<{ request: { id: string } }>(
        "/api/assistance-requests",
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            familyId,
            requesterProfileId,
            category,
            originalMessage: message.trim(),
          }),
        }
      );

      await apiFetch(
        `/api/assistance-requests/${created.request.id}/understand`,
        persona.id,
        { method: "POST", body: "{}" }
      );

      router.replace(`/requests/${created.request.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit request");
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.subtitle}>
        Describe what help is needed. DailyHelpz prepares a draft plan using
        only consented family context.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Who needs assistance</Text>
        <View style={styles.chipRow}>
          {members.map((r) => {
            const active = requesterProfileId === r.id;
            return (
              <Pressable
                key={r.id}
                onPress={() => {
                  safeHaptic();
                  setRequesterProfileId(r.id);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {r.displayName}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Category</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => {
            const active = category === c.value;
            return (
              <Pressable
                key={c.value}
                onPress={() => {
                  safeHaptic();
                  setCategory(c.value);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.labelRow}>
          <Text style={styles.label}>Details</Text>
          <Pressable
            onPress={() => {
              safeHaptic();
              setMessage("I need help arranging a clinic visit tomorrow.");
            }}
          >
            <Text style={styles.quickFill}>Insert example</Text>
          </Pressable>
        </View>

        <TextInput
          multiline
          numberOfLines={4}
          value={message}
          onChangeText={setMessage}
          placeholder="Example: Help arranging a clinic visit tomorrow morning."
          placeholderTextColor={COLORS.inkMuted}
          style={styles.input}
          textAlignVertical="top"
        />

        <View style={styles.privacyBox}>
          <Lock
            size={14}
            color={COLORS.inkSecondary}
            strokeWidth={ICON_STROKE}
          />
          <Text style={styles.privacyText}>
            Only active consented preferences are used. No provider or contact
            is notified until you approve.
          </Text>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <Pressable
          disabled={submitting}
          onPress={handleSubmit}
          style={({ pressed }) => [
            styles.submitBtn,
            submitting && { opacity: 0.7 },
            pressed && { transform: [{ scale: 0.985 }] },
          ]}
        >
          {submitting ? (
            <ActivityIndicator color={COLORS.inkOnDark} />
          ) : (
            <Send
              size={15}
              color={COLORS.inkOnDark}
              strokeWidth={ICON_STROKE}
            />
          )}
          <Text style={styles.submitText}>
            {submitting ? "Generating plan…" : "Submit and generate plan"}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: SPACE.xl, gap: SPACE.lg, paddingBottom: 40 },
  subtitle: { ...TYPE.bodyMuted },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.xl,
    gap: SPACE.md,
    ...SOFT_SHADOW,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { ...TYPE.label, color: COLORS.ink },
  quickFill: { ...TYPE.label, color: COLORS.inkMuted },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.sm },
  chip: {
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  chipActive: {
    backgroundColor: COLORS.surfaceDark,
    borderColor: COLORS.surfaceDark,
  },
  chipText: { ...TYPE.label },
  chipTextActive: { color: COLORS.inkOnDark },
  input: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.md,
    ...TYPE.body,
    minHeight: 112,
  },
  privacyBox: {
    flexDirection: "row",
    gap: SPACE.sm,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: RADII.sm,
    padding: SPACE.md,
    alignItems: "flex-start",
  },
  privacyText: {
    flex: 1,
    ...TYPE.meta,
    color: COLORS.inkSecondary,
  },
  errorBox: {
    backgroundColor: COLORS.roseBg,
    borderRadius: RADII.sm,
    padding: SPACE.md,
  },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "500" },
  submitBtn: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.md,
    paddingVertical: SPACE.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACE.sm,
    marginTop: SPACE.xs,
    ...DARK_SHADOW,
  },
  submitText: { color: COLORS.inkOnDark, fontSize: 14, fontWeight: "500" },
});
