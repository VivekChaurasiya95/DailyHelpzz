import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { PhoneCall, ShieldAlert } from "lucide-react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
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

interface SimulationResult {
  guidance: string;
  locationShared: boolean;
  simulatedContactsNotified: Array<{
    id: string;
    displayName: string;
    relationshipLabel: string;
    emergencyContactPhone: string | null;
  }>;
}

export default function EmergencyDemoScreen() {
  const { persona } = usePersona();
  const [summary, setSummary] = useState(
    "Meera reported feeling dizzy and asked for a family check-in."
  );
  const [confirmed, setConfirmed] = useState(false);
  const [includeLocation, setIncludeLocation] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!confirmed) {
      setError(
        "Please enable the confirmation switch above before running the simulation."
      );
      return;
    }
    safeHaptic();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<SimulationResult>(
        "/api/emergency-simulation",
        persona.id,
        {
          method: "POST",
          body: JSON.stringify({
            familyId: DEFAULT_FAMILY_ID,
            requesterProfileId: "prof_meera",
            situationSummary: summary,
            confirmedContactShare: confirmed,
            includeLocationIfConsented: includeLocation,
          }),
        }
      );
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.banner}>
        <ShieldAlert
          size={18}
          color={COLORS.amberInk}
          strokeWidth={ICON_STROKE}
        />
        <View style={{ flex: 1, gap: SPACE.xs }}>
          <Text style={styles.bannerTag}>Simulation only</Text>
          <Text style={styles.bannerTitle}>Urgent-concern escalation</Text>
          <Text style={styles.bannerText}>
            No real emergency call is placed. In immediate danger, call local
            emergency services (911 / 112) directly.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Situation summary</Text>
        <TextInput
          multiline
          value={summary}
          onChangeText={setSummary}
          style={styles.input}
          textAlignVertical="top"
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>
            Confirm simulated family contact alert
          </Text>
          <Switch
            value={confirmed}
            onValueChange={setConfirmed}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.surfaceDark }}
            thumbColor={COLORS.surface}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>
            Include location only if location share is active
          </Text>
          <Switch
            value={includeLocation}
            onValueChange={setIncludeLocation}
            trackColor={{ false: COLORS.borderStrong, true: COLORS.surfaceDark }}
            thumbColor={COLORS.surface}
          />
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <Pressable
          disabled={busy}
          onPress={run}
          style={({ pressed }) => [
            styles.simBtn,
            pressed && { transform: [{ scale: 0.985 }] },
          ]}
        >
          <PhoneCall
            size={15}
            color={COLORS.inkOnDark}
            strokeWidth={ICON_STROKE}
          />
          <Text style={styles.simBtnText}>
            {busy ? "Running simulation…" : "Run escalation demo"}
          </Text>
        </Pressable>
      </View>

      {result && (
        <View style={styles.card}>
          <Text style={styles.label}>Simulation output</Text>
          <Text style={styles.resultText}>{result.guidance}</Text>
          <Text style={styles.switchLabel}>
            Location shared:{" "}
            {result.locationShared ? "Yes (consented)" : "No (not consented)"}
          </Text>
          {result.simulatedContactsNotified.map((c) => (
            <View key={c.id} style={styles.contactRow}>
              <Text style={styles.contactName}>{c.displayName}</Text>
              <Text style={styles.phone}>{c.emergencyContactPhone}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: SPACE.xl, gap: SPACE.md, paddingBottom: 40 },
  banner: {
    flexDirection: "row",
    gap: SPACE.md,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: RADII.lg,
    padding: SPACE.lg,
  },
  bannerTag: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "500",
    color: COLORS.amberInk,
    opacity: 0.85,
  },
  bannerTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "600",
    color: COLORS.amberInk,
  },
  bannerText: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.amberInk,
    opacity: 0.9,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACE.xl,
    gap: SPACE.md,
    ...SOFT_SHADOW,
  },
  label: { ...TYPE.label, color: COLORS.ink },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADII.sm,
    padding: SPACE.md,
    ...TYPE.body,
    minHeight: 88,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACE.md,
  },
  switchLabel: { flex: 1, ...TYPE.bodyMuted },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "500" },
  simBtn: {
    backgroundColor: COLORS.surfaceDark,
    borderRadius: RADII.md,
    paddingVertical: SPACE.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACE.sm,
    ...DARK_SHADOW,
  },
  simBtnText: { color: COLORS.inkOnDark, fontSize: 14, fontWeight: "500" },
  resultText: { ...TYPE.body },
  contactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: COLORS.bg,
    padding: SPACE.md,
    borderRadius: RADII.sm,
  },
  contactName: { ...TYPE.body, fontWeight: "500" },
  phone: { ...TYPE.meta, ...TYPE.numeric },
});
