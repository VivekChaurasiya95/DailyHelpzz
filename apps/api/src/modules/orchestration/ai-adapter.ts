import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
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

export const SERVICE_PRESET_QUESTIONS: Record<RequestCategory, string[]> = {
  MEDICAL_VISIT_COORDINATION: [
    "Preset (Medical): Which preferred time window and doctor/clinic type should we book?",
    "Preset (Medical): Will you need step-free access or a family companion for the visit?",
  ],
  TRANSPORT_ASSISTANCE: [
    "Preset (Transport): What are the exact pickup address, destination, and pickup time?",
    "Preset (Transport): Is this a one-way ride or a round-trip with waiting time?",
  ],
  HOUSEHOLD_HELP: [
    "Preset (Household): What specific task or repair is needed, and which day/time works for home access?",
    "Preset (Household): Will a family member be home to greet the helper, or should we coordinate entry?",
  ],
  URGENT_CONCERN: [
    "Preset (Urgent): Is anyone in immediate danger? If yes, call local emergency services (112 / 911) right away.",
    "Preset (Urgent): Should we alert the rapid-support contact and family coordinator with your current status?",
  ],
  GENERAL_ASSISTANCE: [
    "Preset: When would you like this assistance arranged, and who should be notified?",
  ],
};

function buildReasonedFollowUps(
  intent: RequestCategory,
  msg: string,
  input: PlanGenerationInput
): string[] {
  const presets = SERVICE_PRESET_QUESTIONS[intent] ?? [];
  const hasNotes = Boolean(input.consentedAssistanceNotes);
  let followUp: string;

  switch (intent) {
    case "MEDICAL_VISIT_COORDINATION":
      if (/\b(tomorrow|morning|evening|today)\b/.test(msg)) {
        followUp = hasNotes
          ? `AI Follow-up (reasoned from your timing & consented notes): Should we lock in ${input.consentedAssistanceNotes} and confirm if transport is also needed?`
          : "AI Follow-up (reasoned from your timing mention): Would you like us to confirm an exact morning or afternoon slot via SMS with Greenwood Community Clinic?";
      } else {
        followUp =
          "AI Follow-up (reasoned from your clinic query): Are there any mobility/accessibility preferences or prescription pickups to include in the booking SMS?";
      }
      break;

    case "TRANSPORT_ASSISTANCE":
      if (/\b(hospital|clinic|doctor|airport|station)\b/.test(msg)) {
        followUp =
          "AI Follow-up (reasoned from destination): Since this involves a scheduled stop, should CareRide wait for the return trip too?";
      } else {
        followUp =
          "AI Follow-up (reasoned from your ride query): How many passengers are traveling, and do you need trunk space or assistance boarding?";
      }
      break;

    case "HOUSEHOLD_HELP":
      if (/\b(plumb|leak|pipe|electric|wire|ac|fridge|repair)\b/.test(msg)) {
        followUp =
          "AI Follow-up (reasoned from repair details): Can you briefly describe the issue so HomeAssist brings the right tools/parts on the first visit?";
      } else {
        followUp =
          "AI Follow-up (reasoned from household query): Are there any supplies to pick up beforehand or recurring preferences to note?";
      }
      break;

    case "URGENT_CONCERN":
      followUp =
        "AI Follow-up (reasoned from urgent wording): Are you currently in a safe spot where RapidAid Urgent Support or a neighbor (Priya) can reach you by phone?";
      break;

    default:
      followUp =
        "AI Follow-up: Which of the 4 family service contacts (Medical, Transport, Household, or Urgent) best matches what you need?";
      break;
  }

  return [...presets, followUp];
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
        clarifyingQuestions: buildReasonedFollowUps("URGENT_CONCERN", msg, input),
        steps: [
          {
            type: "SHOW_PROVIDER_OPTIONS",
            title: "Review RapidAid Urgent Support contact",
            description:
              "Select RapidAid Urgent Support (+919424316742) or a family contact for SMS/Call escalation.",
            requiresApproval: false,
          },
          {
            type: "NOTIFY_FAMILY_COORDINATOR",
            title: "Notify designated family coordinator",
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
        clarifyingQuestions: buildReasonedFollowUps(
          "MEDICAL_VISIT_COORDINATION",
          msg,
          input
        ),
        steps: [
          {
            type: "SHOW_PROVIDER_OPTIONS",
            title: "Review Medical & Clinic contact",
            description:
              "Select Greenwood Community Clinic (+919589062061) to send booking SMS and unlock call.",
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
                  title: "Share non-medical visit summary with selected clinic",
                  description:
                    "Send only approved scheduling and accessibility preferences to the selected clinic.",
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
      return AssistancePlanOutputSchema.parse({
        intent: "TRANSPORT_ASSISTANCE",
        summary: `Coordinate local transport assistance for ${input.requesterName}.`,
        urgencyLabel: "NORMAL",
        clarifyingQuestions: buildReasonedFollowUps(
          "TRANSPORT_ASSISTANCE",
          msg,
          input
        ),
        steps: [
          {
            type: "SHOW_PROVIDER_OPTIONS",
            title: "Review Transport & Rides contact",
            description:
              "Select CareRide Mobility Partner (+917389979488) for SMS booking & GPS route tracking.",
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
          "Approval is required before notifying a coordinator or sending booking SMS.",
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
        clarifyingQuestions: buildReasonedFollowUps(
          "HOUSEHOLD_HELP",
          msg,
          input
        ),
        steps: [
          {
            type: "SHOW_PROVIDER_OPTIONS",
            title: "Review Household & Repairs contact",
            description:
              "Select HomeAssist Household Care (+919039750460) for SMS booking & home visit coordination.",
            requiresApproval: false,
          },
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
      clarifyingQuestions: buildReasonedFollowUps(
        input.requestedCategory ?? "GENERAL_ASSISTANCE",
        msg,
        input
      ),
      steps: [
        {
          type: "SHOW_PROVIDER_OPTIONS",
          title: "Select a family service contact",
          description:
            "Choose from Medical, Transport, Household, or Urgent support contacts.",
          requiresApproval: false,
        },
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
  "Include preset service questions AND at least 1 AI-reasoned follow-up question tailored to the user's query in clarifyingQuestions.",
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

const DEFAULT_BEDROCK_MODEL = "amazon.nova-lite-v1:0";

function createBedrockClient(): BedrockRuntimeClient {
  const region =
    process.env.AWS_REGION?.trim() ||
    process.env.AWS_DEFAULT_REGION?.trim() ||
    "us-east-1";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();

  if (accessKeyId && secretAccessKey) {
    return new BedrockRuntimeClient({
      region,
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  return new BedrockRuntimeClient({ region });
}

export class BedrockPlanAdapter implements AiPlanAdapter {
  public readonly name: string;
  private readonly fallback = new DeterministicFallbackAdapter();
  private readonly modelId: string;

  constructor(model?: string) {
    this.modelId = model && model.length > 0 ? model : DEFAULT_BEDROCK_MODEL;
    this.name = `bedrock:${this.modelId}`;
  }

  async generatePlan(
    input: PlanGenerationInput
  ): Promise<AssistancePlanOutput> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      const userPrompt = JSON.stringify({
        originalMessage: input.originalMessage,
        requestedCategory: input.requestedCategory ?? null,
        requesterName: input.requesterName,
        preferredContactMethod: input.preferredContactMethod,
        consentedAssistanceNotes: input.consentedAssistanceNotes ?? null,
        availableConsentScopes: input.availableConsentScopes,
      });

      const client = createBedrockClient();
      const response = await client.send(
        new ConverseCommand({
          modelId: this.modelId,
          system: [{ text: SYSTEM_PROMPT }],
          messages: [
            {
              role: "user",
              content: [{ text: userPrompt }],
            },
          ],
          inferenceConfig: {
            temperature: 0.2,
            maxTokens: 1024,
          },
        }),
        { abortSignal: controller.signal }
      );

      const rawText =
        response.output?.message?.content
          ?.map((block) => ("text" in block ? block.text ?? "" : ""))
          .join("")
          .trim() ?? "";

      if (!rawText) {
        throw new Error("Empty Bedrock response");
      }

      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

      return AssistancePlanOutputSchema.parse(JSON.parse(cleaned));
    } catch (err) {
      console.warn(
        `[ai-adapter] Bedrock (${this.modelId}) failed, using fallback:`,
        err instanceof Error ? err.message : err
      );
      return this.fallback.generatePlan(input);
    } finally {
      clearTimeout(timeout);
    }
  }
}

export async function probeBedrockHealth(model?: string): Promise<{
  ok: boolean;
  model: string;
  region: string;
  latencyMs: number;
  responsePreview?: string;
  error?: string;
}> {
  const modelId = model?.trim() || process.env.AI_MODEL?.trim() || DEFAULT_BEDROCK_MODEL;
  const region =
    process.env.AWS_REGION?.trim() ||
    process.env.AWS_DEFAULT_REGION?.trim() ||
    "us-east-1";
  const started = Date.now();

  try {
    const client = createBedrockClient();
    const res = await client.send(
      new ConverseCommand({
        modelId,
        messages: [
          {
            role: "user",
            content: [{ text: 'Reply with ONLY {"ok":true}' }],
          },
        ],
        inferenceConfig: {
          temperature: 0,
          maxTokens: 32,
        },
      })
    );
    const text =
      res.output?.message?.content
        ?.map((b) => ("text" in b ? b.text ?? "" : ""))
        .join("")
        .trim() ?? "";
    return {
      ok: text.length > 0,
      model: modelId,
      region,
      latencyMs: Date.now() - started,
      responsePreview: text.slice(0, 120),
    };
  } catch (err) {
    return {
      ok: false,
      model: modelId,
      region,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function createAiPlanAdapter(): AiPlanAdapter {
  const provider = process.env.AI_PROVIDER;
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();

  if (provider === "bedrock") {
    return new BedrockPlanAdapter(model);
  }

  if ((provider === "gemini" || provider === "openai") && apiKey) {
    return new ExternalLlmPlanAdapter(provider, apiKey, model);
  }

  return new DeterministicFallbackAdapter();
}
