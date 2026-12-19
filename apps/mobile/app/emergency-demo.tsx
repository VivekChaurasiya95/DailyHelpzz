import React, { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { PhoneCall, ShieldAlert } from "lucide-react-native";
import { apiFetch, DEFAULT_FAMILY_ID, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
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
    "Meera reported feeling dizzy and asked for family check-in."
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
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.banner}>
        <ShieldAlert size={20} color={COLORS.amberInk} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={styles.bannerTag}>DEMO SIMULATION ONLY (404ERROR)</Text>
          <Text style={styles.bannerTitle}>Urgent-Concern Escalation</Text>
          <Text style={styles.bannerText}>
            No real emergency call is placed. In immediate danger, always call
            local emergency services (911 / 112) directly.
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
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>
            Confirm simulated family contact alert
          </Text>
          <Switch
            value={confirmed}
            onValueChange={setConfirmed}
            trackColor={{ true: COLORS.primary }}
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>
            Include location only if LOCATION_SHARE is granted
          </Text>
          <Switch
            value={includeLocation}
            onValueChange={setIncludeLocation}
            trackColor={{ true: COLORS.primary }}
          />
        </View>

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          disabled={busy}
          onPress={run}
          style={styles.simBtn}
        >
          <PhoneCall size={16} color="#FFFFFF" />
          <Text style={styles.simBtnText}>
            {busy ? "Running simulation..." : "Run Controlled Escalation Demo"}
          </Text>
        </TouchableOpacity>
      </View>

      {result && (
        <View style={styles.card}>
          <Text style={styles.label}>Simulation Output</Text>
          <Text style={styles.bannerText}>{result.guidance}</Text>
          <Text style={styles.switchLabel}>
            Location shared:{" "}
            {result.locationShared ? "Yes (consented)" : "No (not consented)"}
          </Text>
          {result.simulatedContactsNotified.map((c) => (
            <View key={c.id} style={styles.contactRow}>
              <Text style={styles.switchLabel}>{c.displayName}</Text>
              <Text style={styles.phone}>{c.emergencyContactPhone}</Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  banner: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: COLORS.amberBg,
    borderWidth: 1,
    borderColor: COLORS.amberBorder,
    borderRadius: 18,
    padding: 16,
  },
  bannerTag: { fontSize: 10, fontWeight: "700", color: COLORS.amberInk },
  bannerTitle: { fontSize: 16, fontWeight: "700", color: COLORS.amberInk },
  bannerText: { fontSize: 12, color: COLORS.amberInk, lineHeight: 17 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: COLORS.ink,
    minHeight: 80,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  switchLabel: { flex: 1, fontSize: 12, color: COLORS.ink },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "600" },
  simBtn: {
    backgroundColor: "#92400E",
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  simBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  contactRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: COLORS.surfaceMuted,
    padding: 10,
    borderRadius: 10,
  },
  phone: { fontSize: 12, color: COLORS.inkMuted },
});

