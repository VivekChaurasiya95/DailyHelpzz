import {
  AssistancePlanOutputSchema,
  type AssistancePlanOutput,
  type RequestCategory,
} from "@dailyhelpz/contracts";

export interface PlanGenerationInput {
  originalMessage: string;
  requestedCategory?: RequestCategory;
  requesterName: string;
  preferredContactMethod: string;
  consentedAssistanceNotes?: string | null;
  availableConsentScopes: string[];
}

export interface AiPlanAdapter {
  readonly name: string;
  generatePlan(input: PlanGenerationInput): Promise<AssistancePlanOutput>;
}

/**
 * Deterministic rule-based adapter used as the default/fallback so the
 * coordination workflow never breaks if an external LLM is unavailable.
 */
export class DeterministicFallbackAdapter implements AiPlanAdapter {
  public readonly name = "deterministic-fallback";

  async generatePlan(
    input: PlanGenerationInput
  ): Promise<AssistancePlanOutput> {
    const msg = input.originalMessage.toLowerCase();

    const isUrgent =
      input.requestedCategory === "URGENT_CONCERN" ||
      /\b(chest pain|fall|fell|bleeding|unconscious|breathe|breathing|urgent|emergency|dizzy|fainted)\b/.test(
        msg
      );

    if (isUrgent) {
      return AssistancePlanOutputSchema.parse({
        intent: "URGENT_CONCERN",
        summary: `Urgent concern reported by ${input.requesterName}: review immediate safety guidance and confirm emergency contact notification.`,
        urgencyLabel: "URGENT_REVIEW",
        clarifyingQuestions: [
          "Is anyone in immediate physical danger right now? If yes, contact local emergency services directly.",
        ],
        steps: [
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify designated family coordinator (Demo)",
            description:
              "Send an urgent in-app alert to the family coordinator after explicit confirmation.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "DailyHelpz is a coordination tool, not a medical or emergency dispatch service. Call local emergency services for immediate danger.",
      });
    }

    const isMedicalVisit =
      input.requestedCategory === "MEDICAL_VISIT_COORDINATION" ||
      /\b(clinic|doctor|appointment|checkup|hospital|pharmacy|medical|visit)\b/.test(
        msg
      );

    if (isMedicalVisit) {
      const hasNotes = Boolean(input.consentedAssistanceNotes);
      return AssistancePlanOutputSchema.parse({
        intent: "MEDICAL_VISIT_COORDINATION",
        summary: `Help arrange a non-emergency clinic visit for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: [
          hasNotes
            ? "Does a morning window (9:00 AM - 11:30 AM) still work for this visit?"
            : "What time window works best for the clinic visit?",
        ],
        steps: [
          {
            type: "SHOW_PROVIDER_OPTIONS",
            title: "Review sample nearby clinics (Demo data)",
            description:
              "Present seeded clinic options matching accessibility preferences for review.",
            requiresApproval: false,
          },
          {
            type: "CONFIRM_TIME_WINDOW",
            title: "Confirm preferred time window",
            description: hasNotes
              ? `Use consented preference (${input.consentedAssistanceNotes}) to pre-fill morning preference.`
              : "Ask requester or coordinator to confirm a preferred appointment window.",
            requiresApproval: false,
          },
          {
            type: "ASK_TRANSPORT_NEED",
            title: "Check if transport assistance is needed",
            description:
              "Confirm whether a ride or companion is needed for the visit.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify family coordinator to arrange next step",
            description:
              "Share the approved request summary and selected clinic option with the designated family coordinator.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "This is coordination support, not medical advice or diagnosis.",
      });
    }

    const isTransport =
      input.requestedCategory === "TRANSPORT_ASSISTANCE" ||
      /\b(ride|cab|taxi|transport|drive|pickup|drop)\b/.test(msg);

    if (isTransport) {
      return AssistancePlanOutputSchema.parse({
        intent: "TRANSPORT_ASSISTANCE",
        summary: `Coordinate local transport assistance for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: ["What pickup time and destination are needed?"],
        steps: [
          {
            type: "SHOW_PROVIDER_OPTIONS",
            title: "Review sample transport options (Demo data)",
            description:
              "Show seeded community transport partners for family review.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify family coordinator to confirm pickup",
            description:
              "Send the approved transport details to the designated coordinator.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "Sample transport options are demo data. Approval is required before notifying a coordinator.",
      });
    }

    return AssistancePlanOutputSchema.parse({
      intent: input.requestedCategory ?? "GENERAL_ASSISTANCE",
      summary: `Coordinate family assistance for ${input.requesterName}.`,
      urgencyLabel: "NORMAL",
      clarifyingQuestions: [
        "When would you like this assistance arranged?",
      ],
      steps: [
        {
          type: "CONFIRM_TIME_WINDOW",
          title: "Confirm timing and details",
          description: "Clarify when help is needed and any preferences.",
          requiresApproval: false,
        },
        {
          type: "NOTIFY_FAMILY_COORDINATOR",
          title: "Notify family coordinator",
          description:
            "Share the approved request summary with the designated family coordinator.",
          requiresApproval: true,
          requiredConsentScope: "CONTACT_COORDINATION",
        },
      ],
      contextUsed: this.buildContextUsed(input),
      safetyNote:
        "No external action is taken until a family member explicitly approves the plan.",
    });
  }

  private buildContextUsed(input: PlanGenerationInput): string[] {
    const used = [`preferred_contact_method (${input.preferredContactMethod})`];
    if (input.consentedAssistanceNotes) {
      used.push("assistance_notes (consented)");
    }
    return used;
  }
}

export function createAiPlanAdapter(): AiPlanAdapter {
  // For the hackathon MVP, default to deterministic fallback when no external key is provided.
  // External LLM adapters can be plugged in here behind the same AiPlanAdapter interface.
  return new DeterministicFallbackAdapter();
}

