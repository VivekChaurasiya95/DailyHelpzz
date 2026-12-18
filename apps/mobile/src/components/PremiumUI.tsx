import React, { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Check, ChevronDown, ShieldAlert } from "lucide-react-native";
import { useRouter } from "expo-router";
import { CARD_SHADOW, COLORS, getStatusStyle } from "@/theme";
import { DEMO_PERSONAS, usePersona } from "@/lib/api";

export function safeHaptic(
  style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light
) {
  Haptics.impactAsync(style).catch(() => {});
}

export function StatusPill({ status }: { status: string }) {
  const { bg, ink, label } = getStatusStyle(status);
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: ink }]}>{label}</Text>
    </View>
  );
}

export function PremiumHeader() {
  const { persona, setPersonaId } = usePersona();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <View style={styles.headerRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            safeHaptic();
            setOpen(true);
          }}
          style={styles.personaChip}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{persona.initials}</Text>
          </View>
          <View>
            <Text style={styles.personaName}>{persona.shortName}</Text>
            <Text style={styles.personaRole}>{persona.roleLabel}</Text>
          </View>
          <ChevronDown size={16} color={COLORS.inkMuted} />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            safeHaptic();
            router.push("/emergency-demo");
          }}
          style={styles.urgentBtn}
        >
          <ShieldAlert size={14} color={COLORS.amberInk} />
          <Text style={styles.urgentBtnText}>Urgent Demo</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Switch Family Persona</Text>
            <Text style={styles.sheetSub}>
              Test consent boundaries and approvals from each member’s perspective.
            </Text>

            <View style={{ gap: 10, marginTop: 16 }}>
              {DEMO_PERSONAS.map((p) => {
                const selected = p.id === persona.id;
                return (
                  <TouchableOpacity
                    key={p.id}
                    activeOpacity={0.8}
                    onPress={() => {
                      safeHaptic(Haptics.ImpactFeedbackStyle.Medium);
                      setPersonaId(p.id);
                      setOpen(false);
                    }}
                    style={[
                      styles.sheetOption,
                      selected && styles.sheetOptionSelected,
                    ]}
                  >
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{p.initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.optionName}>{p.name}</Text>
                      <Text style={styles.optionRole}>{p.roleLabel}</Text>
                    </View>
                    {selected && <Check size={18} color={COLORS.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.bg,
  },
  personaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...CARD_SHADOW,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 999,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  personaName: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.ink,
  },
  personaRole: {
    fontSize: 10,
    color: COLORS.inkMuted,
  },
  urgentBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.amberBg,
    borderColor: COLORS.amberBorder,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  urgentBtnText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.amberInk,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: COLORS.border,
    alignSelf: "center",
    marginBottom: 14,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.ink,
  },
  sheetSub: {
    fontSize: 13,
    color: COLORS.inkSecondary,
    marginTop: 4,
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  sheetOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surfaceTint,
  },
  optionName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.ink,
  },
  optionRole: {
    fontSize: 12,
    color: COLORS.inkMuted,
  },
});

