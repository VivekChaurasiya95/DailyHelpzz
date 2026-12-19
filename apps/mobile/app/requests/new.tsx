import React, { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Lock, Send } from "lucide-react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic } from "@/components/PremiumUI";

const CATEGORIES = [
  { value: "GENERAL_ASSISTANCE", label: "Auto-detect" },
  { value: "MEDICAL_VISIT_COORDINATION", label: "Clinic Visit" },
  { value: "TRANSPORT_ASSISTANCE", label: "Transport" },
  { value: "HOUSEHOLD_HELP", label: "Household" },
] as const;

const REQUESTERS = [
  { id: "prof_meera", label: "Meera (Parent)" },
  { id: "prof_aarav", label: "Aarav (Coordinator)" },
  { id: "prof_priya", label: "Priya (Neighbor)" },
  { id: "prof_rohan", label: "Rohan (Sibling)" },
];

export default function NewRequestScreen() {
  const router = useRouter();
  const { persona } = usePersona();
  const [requesterProfileId, setRequesterProfileId] = useState("prof_meera");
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
            familyId: DEFAULT_FAMILY_ID,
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
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.subtitle}>
        Describe what help is needed. DailyHelpz will prepare a plan using only
        consented family context.
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Who needs assistance?</Text>
        <View style={styles.chipRow}>
          {REQUESTERS.map((r) => {
            const active = requesterProfileId === r.id;
            return (
              <TouchableOpacity
                key={r.id}
                onPress={() => {
                  safeHaptic();
                  setRequesterProfileId(r.id);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {r.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Category (optional)</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => {
            const active = category === c.value;
            return (
              <TouchableOpacity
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
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.labelRow}>
          <Text style={styles.label}>What help is needed?</Text>
          <TouchableOpacity
            onPress={() => {
              safeHaptic();
              setMessage("I need help arranging a clinic visit tomorrow.");
            }}
          >
            <Text style={styles.quickFill}>Use demo clinic request</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          multiline
          numberOfLines={4}
          value={message}
          onChangeText={setMessage}
          placeholder="e.g., I need help arranging a clinic visit tomorrow."
          placeholderTextColor={COLORS.inkMuted}
          style={styles.input}
          textAlignVertical="top"
        />

        <View style={styles.privacyBox}>
          <Lock size={15} color={COLORS.primary} />
          <Text style={styles.privacyText}>
            Only active consented preferences are used. No coordinator or
            provider is contacted until you explicitly approve.
          </Text>
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          activeOpacity={0.9}
          disabled={submitting}
          onPress={handleSubmit}
          style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Send size={16} color="#FFFFFF" />
          )}
          <Text style={styles.submitText}>
            {submitting ? "Generating plan..." : "Submit & Generate Plan"}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  subtitle: { fontSize: 13, color: COLORS.inkSecondary, lineHeight: 19 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    gap: 14,
    ...CARD_SHADOW,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  quickFill: { fontSize: 12, fontWeight: "600", color: COLORS.primary },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: COLORS.inkSecondary },
  chipTextActive: { color: "#FFFFFF" },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    fontSize: 14,
    color: COLORS.ink,
    minHeight: 110,
  },
  privacyBox: {
    flexDirection: "row",
    gap: 10,
    backgroundColor: COLORS.surfaceTint,
    borderRadius: 14,
    padding: 12,
    alignItems: "flex-start",
  },
  privacyText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.inkSecondary,
    lineHeight: 17,
  },
  errorBox: {
    backgroundColor: COLORS.roseBg,
    borderRadius: 12,
    padding: 12,
  },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "600" },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});

