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
import { Users, Wrench } from "lucide-react-native";
import { apiFetch, usePersona } from "@/lib/api";
import { CARD_SHADOW, COLORS } from "@/theme";
import { safeHaptic } from "@/components/PremiumUI";

const SERVICE_OPTIONS = [
  { category: "MEDICAL_VISIT_COORDINATION", tag: "Medical & Clinic" },
  { category: "TRANSPORT_ASSISTANCE", tag: "Transport & Rides" },
  { category: "HOUSEHOLD_HELP", tag: "Household & Repairs" },
  { category: "URGENT_CONCERN", tag: "Urgent & Emergency" },
] as const;

export default function AuthScreen() {
  const router = useRouter();
  const { loginAsUser, loginAsProvider } = usePersona();

  const [role, setRole] = useState<"FAMILY_USER" | "SERVICE_PROVIDER">(
    "FAMILY_USER"
  );
  const [mode, setMode] = useState<"SIGNUP" | "LOGIN">("SIGNUP");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shared credentials
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Family user fields
  const [displayName, setDisplayName] = useState("");
  const [familyName, setFamilyName] = useState("");
  const [inviteCode, setInviteCode] = useState("");

  // Service provider fields + relevant placeholders
  const [providerName, setProviderName] = useState("");
  const [phoneLabel, setPhoneLabel] = useState("");
  const [selectedServiceIdx, setSelectedServiceIdx] = useState(0);
  const [addressLabel, setAddressLabel] = useState("");
  const [serviceArea, setServiceArea] = useState("Sector 10 - 18 (5 km radius)");
  const [operatingHours, setOperatingHours] = useState("8:00 AM - 8:00 PM");
  const [hourlyRateLabel, setHourlyRateLabel] = useState("Standard visit fee Rs. 300");
  const [bio, setBio] = useState(
    "Verified local care & assistance provider supporting families via SMS and call."
  );

  const handleSubmit = async () => {
    setError(null);

    if (!email.trim().includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (mode === "SIGNUP") {
      if (role === "FAMILY_USER" && displayName.trim().length < 2) {
        setError("Please enter your full name (at least 2 characters).");
        return;
      }
      if (role === "SERVICE_PROVIDER") {
        if (providerName.trim().length < 2) {
          setError("Please enter your provider or business name.");
          return;
        }
        if (phoneLabel.trim().length < 5) {
          setError("Please enter a valid contact phone number.");
          return;
        }
        if (addressLabel.trim().length < 3) {
          setError("Please enter your service address.");
          return;
        }
      }
    }

    setBusy(true);
    safeHaptic();

    try {
      if (role === "FAMILY_USER") {
        if (mode === "SIGNUP") {
          const res = await apiFetch<{
            token?: string;
            user: { id: string; displayName: string };
            family: { id: string; name: string; inviteCode?: string } | null;
            profileId: string | null;
          }>("/api/auth/user/signup", "", {
            method: "POST",
            body: JSON.stringify({
              displayName: displayName.trim(),
              email: email.trim(),
              password,
              ...(familyName.trim() ? { familyName: familyName.trim() } : {}),
            }),
          });

          let activeFamily = res.family;
          let roleDesc = res.family ? `${res.family.name} · Owner` : "Family Owner";

          if (inviteCode.trim() && res.token) {
            const joined = await apiFetch<{
              family: { id: string; name: string };
              membership: { role: string };
            }>("/api/families/join", res.user.id, {
              method: "POST",
              headers: { Authorization: `Bearer ${res.token}` },
              body: JSON.stringify({ inviteCode: inviteCode.trim().toUpperCase() }),
            });
            activeFamily = joined.family;
            roleDesc = `${joined.family.name} · ${joined.membership.role}`;
          }

          const initials = res.user.displayName
            .split(" ")
            .map((s) => s[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();

          loginAsUser(
            {
              id: res.user.id,
              name: res.user.displayName,
              shortName: res.user.displayName.split(" ")[0],
              roleLabel: roleDesc,
              profileId: res.profileId ?? "prof_meera",
              initials: initials || "FM",
            },
            activeFamily?.id ?? null,
            res.token ?? null
          );
          router.replace("/");
          return;
        }

        const res = await apiFetch<{
          token?: string;
          user: { id: string; displayName: string };
          family: { id: string; name: string } | null;
          profileId: string | null;
        }>("/api/auth/user/login", "", {
          method: "POST",
          body: JSON.stringify({ email: email.trim(), password }),
        });

        const initials = res.user.displayName
          .split(" ")
          .map((s) => s[0])
          .join("")
          .slice(0, 2)
          .toUpperCase();

        loginAsUser(
          {
            id: res.user.id,
            name: res.user.displayName,
            shortName: res.user.displayName.split(" ")[0],
            roleLabel: res.family ? `${res.family.name}` : "Family Member",
            profileId: res.profileId ?? "prof_meera",
            initials: initials || "FM",
          },
          res.family?.id ?? null,
          res.token ?? null
        );
        router.replace("/");
        return;
      }

      // SERVICE PROVIDER FLOW
      if (mode === "SIGNUP") {
        const svc = SERVICE_OPTIONS[selectedServiceIdx];
        const res = await apiFetch<{
          token?: string;
          provider: {
            id: string;
            name: string;
            serviceTag: string;
            phoneLabel: string;
          };
        }>("/api/auth/provider/signup", "", {
          method: "POST",
          body: JSON.stringify({
            name: providerName.trim(),
            email: email.trim(),
            password,
            phoneLabel: phoneLabel.trim(),
            category: svc.category,
            serviceTag: svc.tag,
            addressLabel: addressLabel.trim(),
            serviceArea: serviceArea.trim(),
            operatingHours: operatingHours.trim(),
            hourlyRateLabel: hourlyRateLabel.trim(),
            bio: bio.trim(),
          }),
        });

        loginAsProvider(res.provider, res.token ?? null);
        router.replace("/provider-portal" as never);
        return;
      }

      const res = await apiFetch<{
        token?: string;
        provider: {
          id: string;
          name: string;
          serviceTag: string;
          phoneLabel: string;
        };
      }>("/api/auth/provider/login", "", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      loginAsProvider(res.provider, res.token ?? null);
      router.replace("/provider-portal" as never);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Choose Your Role</Text>
      <Text style={styles.sub}>
        Separate accounts for Family Members and Service Providers.
      </Text>

      {/* Role Switcher */}
      <View style={styles.roleRow}>
        <TouchableOpacity
          onPress={() => {
            safeHaptic();
            setRole("FAMILY_USER");
            setError(null);
          }}
          style={[
            styles.roleBtn,
            role === "FAMILY_USER" && styles.roleBtnActive,
          ]}
        >
          <Users
            size={16}
            color={role === "FAMILY_USER" ? "#FFFFFF" : COLORS.ink}
          />
          <Text
            style={[
              styles.roleBtnText,
              role === "FAMILY_USER" && styles.roleBtnTextActive,
            ]}
          >
            Family Member
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            safeHaptic();
            setRole("SERVICE_PROVIDER");
            setError(null);
          }}
          style={[
            styles.roleBtn,
            role === "SERVICE_PROVIDER" && styles.roleBtnActive,
          ]}
        >
          <Wrench
            size={16}
            color={role === "SERVICE_PROVIDER" ? "#FFFFFF" : COLORS.ink}
          />
          <Text
            style={[
              styles.roleBtnText,
              role === "SERVICE_PROVIDER" && styles.roleBtnTextActive,
            ]}
          >
            Service Provider
          </Text>
        </TouchableOpacity>
      </View>

      {/* Sign Up / Sign In Toggle */}
      <View style={styles.modeRow}>
        {(["SIGNUP", "LOGIN"] as const).map((m) => (
          <TouchableOpacity
            key={m}
            onPress={() => {
              setMode(m);
              setError(null);
            }}
            style={[styles.modeBtn, mode === m && styles.modeBtnActive]}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === m && styles.modeBtnTextActive,
              ]}
            >
              {m === "SIGNUP" ? "Create Account" : "Sign In"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.card}>
        {role === "FAMILY_USER" && mode === "SIGNUP" && (
          <>
            <Text style={styles.label}>Your Full Name</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="e.g., Ananya Verma"
              style={styles.input}
            />

            <Text style={styles.label}>Family Name (auto-assigns you as Owner)</Text>
            <TextInput
              value={familyName}
              onChangeText={setFamilyName}
              placeholder="e.g., Verma Family (optional)"
              style={styles.input}
            />

            <Text style={styles.label}>Join via Family Invite Code (Optional)</Text>
            <TextInput
              value={inviteCode}
              onChangeText={setInviteCode}
              placeholder="e.g., DHZ-482910 (leave blank to create new)"
              autoCapitalize="characters"
              style={styles.input}
            />
          </>
        )}

        {role === "SERVICE_PROVIDER" && mode === "SIGNUP" && (
          <>
            <Text style={styles.label}>Provider / Business Name</Text>
            <TextInput
              value={providerName}
              onChangeText={setProviderName}
              placeholder="e.g., Sunrise Home Care"
              style={styles.input}
            />

            <Text style={styles.label}>Service Category</Text>
            <View style={styles.chipRow}>
              {SERVICE_OPTIONS.map((opt, idx) => (
                <TouchableOpacity
                  key={opt.category}
                  onPress={() => setSelectedServiceIdx(idx)}
                  style={[
                    styles.chip,
                    selectedServiceIdx === idx && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedServiceIdx === idx && styles.chipTextActive,
                    ]}
                  >
                    {opt.tag}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Contact Phone Number (for SMS &amp; Call)</Text>
            <TextInput
              value={phoneLabel}
              onChangeText={setPhoneLabel}
              placeholder="+9198XXXXXXXX"
              keyboardType="phone-pad"
              style={styles.input}
            />

            <Text style={styles.label}>Service Address</Text>
            <TextInput
              value={addressLabel}
              onChangeText={setAddressLabel}
              placeholder="e.g., 18 Park Street, Sector 14"
              style={styles.input}
            />

            <Text style={styles.label}>Service Coverage Area</Text>
            <TextInput
              value={serviceArea}
              onChangeText={setServiceArea}
              placeholder="e.g., Sector 10 - 18 (5 km radius)"
              style={styles.input}
            />

            <Text style={styles.label}>Operating Hours</Text>
            <TextInput
              value={operatingHours}
              onChangeText={setOperatingHours}
              placeholder="e.g., 8:00 AM - 8:00 PM"
              style={styles.input}
            />

            <Text style={styles.label}>Rate / Fee Placeholder</Text>
            <TextInput
              value={hourlyRateLabel}
              onChangeText={setHourlyRateLabel}
              placeholder="e.g., Visit charge Rs. 300"
              style={styles.input}
            />

            <Text style={styles.label}>Service Bio / Credentials</Text>
            <TextInput
              multiline
              value={bio}
              onChangeText={setBio}
              style={[styles.input, { minHeight: 70 }]}
            />
          </>
        )}

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
          style={styles.input}
        />

        <Text style={styles.label}>Password (min 6 characters)</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="••••••••"
          style={styles.input}
        />

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          disabled={busy}
          onPress={handleSubmit}
          style={[styles.submitBtn, busy && { opacity: 0.7 }]}
        >
          {busy ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>
              {mode === "SIGNUP"
                ? role === "FAMILY_USER"
                  ? "Create Family Account"
                  : "Register Service Provider"
                : "Sign In"}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "700", color: COLORS.ink },
  sub: { fontSize: 13, color: COLORS.inkMuted },
  roleRow: { flexDirection: "row", gap: 10 },
  roleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingVertical: 12,
  },
  roleBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  roleBtnText: { fontSize: 13, fontWeight: "700", color: COLORS.ink },
  roleBtnTextActive: { color: "#FFFFFF" },
  modeRow: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modeBtn: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 9 },
  modeBtnActive: { backgroundColor: COLORS.surface, ...CARD_SHADOW },
  modeBtnText: { fontSize: 12, fontWeight: "600", color: COLORS.inkMuted },
  modeBtnTextActive: { color: COLORS.ink, fontWeight: "700" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
    ...CARD_SHADOW,
  },
  label: { fontSize: 12, fontWeight: "700", color: COLORS.ink },
  input: {
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.ink,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 11, fontWeight: "600", color: COLORS.inkSecondary },
  chipTextActive: { color: "#FFFFFF" },
  errorBox: { backgroundColor: COLORS.roseBg, borderRadius: 10, padding: 10 },
  errorText: { fontSize: 12, color: COLORS.roseInk, fontWeight: "600" },
  submitBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  submitText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});

