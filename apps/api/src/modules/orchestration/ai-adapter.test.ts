import { describe, expect, it, vi } from "vitest";
import {
  BedrockPlanAdapter,
  createAiPlanAdapter,
  DeterministicFallbackAdapter,
  ExternalLlmPlanAdapter,
} from "./ai-adapter.js";
import {
  CancelRequestInputSchema,
  UpdateMemberProfileInputSchema,
} from "@dailyhelpz/contracts";

describe("DeterministicFallbackAdapter", () => {
  const adapter = new DeterministicFallbackAdapter();

  it("classifies household help requests and includes coordinator approval", async () => {
    const plan = await adapter.generatePlan({
      originalMessage: "Need help with grocery delivery and light cleaning.",
      requesterName: "Meera Sharma",
      preferredContactMethod: "Phone call",
      availableConsentScopes: ["CONTACT_COORDINATION"],
    });

    expect(plan.intent).toBe("HOUSEHOLD_HELP");
    expect(plan.steps.some((s) => s.type === "NOTIFY_FAMILY_COORDINATOR" && s.requiresApproval)).toBe(true);
  });

  it("classifies urgent concern without medical diagnosis", async () => {
    const plan = await adapter.generatePlan({
      originalMessage: "Meera fell and feels dizzy.",
      requesterName: "Meera Sharma",
      preferredContactMethod: "Phone call",
      availableConsentScopes: ["CONTACT_COORDINATION"],
    });

    expect(plan.intent).toBe("URGENT_CONCERN");
    expect(plan.urgencyLabel).toBe("URGENT_REVIEW");
    expect(plan.safetyNote).toContain("not a medical or emergency dispatch service");
  });

  it("classifies transport requests", async () => {
    const plan = await adapter.generatePlan({
      originalMessage: "Need a cab pickup tomorrow morning.",
      requesterName: "Meera Sharma",
      preferredContactMethod: "Phone call",
      availableConsentScopes: [],
    });

    expect(plan.intent).toBe("TRANSPORT_ASSISTANCE");
    expect(plan.steps.some((s) => s.type === "SHOW_PROVIDER_OPTIONS")).toBe(true);
  });
});

describe("ExternalLlmPlanAdapter", () => {
  it("falls back to DeterministicFallbackAdapter when external API fails", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new Error("Network timeout"));

    const adapter = new ExternalLlmPlanAdapter("openai", "test-key");
    const plan = await adapter.generatePlan({
      originalMessage: "Need help arranging a clinic visit.",
      requesterName: "Meera Sharma",
      preferredContactMethod: "Phone call",
      availableConsentScopes: ["CONTACT_COORDINATION"],
    });

    expect(plan.intent).toBe("MEDICAL_VISIT_COORDINATION");
    fetchSpy.mockRestore();
  });

  it("selects BedrockPlanAdapter when AI_PROVIDER is bedrock", () => {
    const prev = process.env.AI_PROVIDER;
    const prevModel = process.env.AI_MODEL;
    process.env.AI_PROVIDER = "bedrock";
    process.env.AI_MODEL = "amazon.nova-lite-v1:0";
    try {
      const adapter = createAiPlanAdapter();
      expect(adapter).toBeInstanceOf(BedrockPlanAdapter);
      expect(adapter.name).toBe("bedrock:amazon.nova-lite-v1:0");
    } finally {
      process.env.AI_PROVIDER = prev;
      process.env.AI_MODEL = prevModel;
    }
  });
});

describe("Contract schemas for profile update and request cancellation", () => {
  it("validates UpdateMemberProfileInputSchema", () => {
    const parsed = UpdateMemberProfileInputSchema.parse({
      preferredContactMethod: "SMS",
      preferredClinicLabel: "Greenwood Clinic",
      assistanceNotes: null,
    });
    expect(parsed.preferredContactMethod).toBe("SMS");
    expect(parsed.assistanceNotes).toBeNull();
  });

  it("validates CancelRequestInputSchema", () => {
    const parsed = CancelRequestInputSchema.parse({
      reason: "No longer needed",
    });
    expect(parsed.reason).toBe("No longer needed");
  });
});

