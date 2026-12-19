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
      const isHousehold =
      input.requestedCategory === "HOUSEHOLD_HELP" ||
      /\b(grocery|groceries|meal|clean|cleaning|laundry|errand|household|repair|plumbing|electrician|delivery)\b/.test(
        msg
      );

    if (isHousehold) {
      return AssistancePlanOutputSchema.parse({
        intent: "HOUSEHOLD_HELP",
        summary: `Coordinate household assistance for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: [
          "Which day and time window works best for someone to help at home?",
        ],
        steps: [
          {
            type: "CONFIRM_TIME_WINDOW",
            title: "Confirm preferred home-visit window",
            description:
              "Confirm when household help is needed and any access instructions.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify family coordinator or trusted contact",
            description:
              "Share the approved household help request so a family member or trusted neighbor can claim it.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "No external service is contacted until a family member explicitly approves the plan.",
      });
    }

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
      const isHousehold =
      input.requestedCategory === "HOUSEHOLD_HELP" ||
      /\b(grocery|groceries|meal|clean|cleaning|laundry|errand|household|repair|plumbing|electrician|delivery)\b/.test(
        msg
      );

    if (isHousehold) {
      return AssistancePlanOutputSchema.parse({
        intent: "HOUSEHOLD_HELP",
        summary: `Coordinate household assistance for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: [
          "Which day and time window works best for someone to help at home?",
        ],
        steps: [
          {
            type: "CONFIRM_TIME_WINDOW",
            title: "Confirm preferred home-visit window",
            description:
              "Confirm when household help is needed and any access instructions.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify family coordinator or trusted contact",
            description:
              "Share the approved household help request so a family member or trusted neighbor can claim it.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "No external service is contacted until a family member explicitly approves the plan.",
      });
    }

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
          ...(input.availableConsentScopes.includes("PROVIDER_SUMMARY_SHARE")
            ? [
                {
                  type: "SHARE_SUMMARY_WITH_PROVIDER" as const,
                  title: "Share non-medical visit summary with selected clinic (Demo)",
                  description:
                    "Send only approved scheduling and accessibility preferences to the selected demo clinic.",
                  requiresApproval: true,
                  requiredConsentScope: "PROVIDER_SUMMARY_SHARE" as const,
                },
              ]
            : []),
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
      const isHousehold =
      input.requestedCategory === "HOUSEHOLD_HELP" ||
      /\b(grocery|groceries|meal|clean|cleaning|laundry|errand|household|repair|plumbing|electrician|delivery)\b/.test(
        msg
      );

    if (isHousehold) {
      return AssistancePlanOutputSchema.parse({
        intent: "HOUSEHOLD_HELP",
        summary: `Coordinate household assistance for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: [
          "Which day and time window works best for someone to help at home?",
        ],
        steps: [
          {
            type: "CONFIRM_TIME_WINDOW",
            title: "Confirm preferred home-visit window",
            description:
              "Confirm when household help is needed and any access instructions.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify family coordinator or trusted contact",
            description:
              "Share the approved household help request so a family member or trusted neighbor can claim it.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "No external service is contacted until a family member explicitly approves the plan.",
      });
    }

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

    const isHousehold =
      input.requestedCategory === "HOUSEHOLD_HELP" ||
      /\b(grocery|groceries|meal|clean|cleaning|laundry|errand|household|repair|plumbing|electrician|delivery)\b/.test(
        msg
      );

    if (isHousehold) {
      return AssistancePlanOutputSchema.parse({
        intent: "HOUSEHOLD_HELP",
        summary: `Coordinate household assistance for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: [
          "Which day and time window works best for someone to help at home?",
        ],
        steps: [
          {
            type: "CONFIRM_TIME_WINDOW",
            title: "Confirm preferred home-visit window",
            description:
              "Confirm when household help is needed and any access instructions.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify family coordinator or trusted contact",
            description:
              "Share the approved household help request so a family member or trusted neighbor can claim it.",
            requiresApproval: true,
            requiredConsentScope: "CONTACT_COORDINATION",
          },
        ],
        contextUsed: this.buildContextUsed(input),
        safetyNote:
          "No external service is contacted until a family member explicitly approves the plan.",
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

const SYSTEM_PROMPT = [
  "You are DailyHelpz's family care coordination planner.",
  "Return ONLY valid JSON matching the exact schema: { intent, summary, urgencyLabel, clarifyingQuestions, steps, contextUsed, safetyNote }.",
  "Allowed intent: MEDICAL_VISIT_COORDINATION, TRANSPORT_ASSISTANCE, HOUSEHOLD_HELP, URGENT_CONCERN, GENERAL_ASSISTANCE.",
  "Allowed urgencyLabel: LOW, NORMAL, ELEVATED, URGENT_REVIEW.",
  "Allowed step types: SHOW_PROVIDER_OPTIONS, CONFIRM_TIME_WINDOW, ASK_TRANSPORT_NEED, NOTIFY_FAMILY_COORDINATOR, SHARE_SUMMARY_WITH_PROVIDER.",
  "Never diagnose medical conditions or claim emergency dispatch. Always set requiresApproval=true on NOTIFY_FAMILY_COORDINATOR and SHARE_SUMMARY_WITH_PROVIDER.",
].join(" ");

export class ExternalLlmPlanAdapter implements AiPlanAdapter {
  public readonly name: string;
  private readonly fallback = new DeterministicFallbackAdapter();

  constructor(
    private readonly provider: "gemini" | "openai",
    private readonly apiKey: string,
    private readonly model?: string
  ) {
    this.name = `${provider}-with-fallback`;
  }

  async generatePlan(
    input: PlanGenerationInput
  ): Promise<AssistancePlanOutput> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const userPrompt = JSON.stringify({
        originalMessage: input.originalMessage,
        requestedCategory: input.requestedCategory ?? null,
        requesterName: input.requesterName,
        preferredContactMethod: input.preferredContactMethod,
        consentedAssistanceNotes: input.consentedAssistanceNotes ?? null,
        availableConsentScopes: input.availableConsentScopes,
      });

      const rawText =
        this.provider === "gemini"
          ? await this.callGemini(userPrompt, controller.signal)
          : await this.callOpenAi(userPrompt, controller.signal);

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

      return AssistancePlanOutputSchema.parse(JSON.parse(cleaned));
    } catch {
      return this.fallback.generatePlan(input);
    } finally {
      clearTimeout(timeout);
    }
  }

  private async callGemini(
    userPrompt: string,
    signal: AbortSignal
  ): Promise<string> {
    const modelName = this.model || "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: `${SYSTEM_PROMPT}\n\nInput:\n${userPrompt}` }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error("Empty Gemini response");
    }
    return text;
  }

  private async callOpenAi(
    userPrompt: string,
    signal: AbortSignal
  ): Promise<string> {
    const modelName = this.model || "gpt-4o-mini";
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      signal,
      body: JSON.stringify({
        model: modelName,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error("Empty OpenAI response");
    }
    return text;
  }
}

export function createAiPlanAdapter(): AiPlanAdapter {
  const provider = process.env.AI_PROVIDER;
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();

  if ((provider === "gemini" || provider === "openai") && apiKey) {
    return new ExternalLlmPlanAdapter(provider, apiKey, model);
  }

  return new DeterministicFallbackAdapter();
}

