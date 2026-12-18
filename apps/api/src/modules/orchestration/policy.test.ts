import { describe, expect, it } from "vitest";
import { evaluatePlanPolicy } from "./policy.js";
import { DeterministicFallbackAdapter } from "./ai-adapter.js";

describe("Deterministic Policy Engine", () => {
  it("strips unconsented assistance_notes and flags missing consent scope", async () => {
    const adapter = new DeterministicFallbackAdapter();
    const rawPlan = await adapter.generatePlan({
      originalMessage: "I need help arranging a clinic visit tomorrow.",
      requesterName: "Meera Sharma",
      preferredContactMethod: "Phone call",
      consentedAssistanceNotes: "Prefers morning visits",
      availableConsentScopes: [],
    });

    // Evaluate with NO active grants (simulating revoked consent)
    const result = evaluatePlanPolicy(rawPlan, []);

    expect(result.requiresApproval).toBe(true);
    expect(
      result.validatedPlan.contextUsed.some((c) =>
        c.includes("assistance_notes")
      )
    ).toBe(false);
    expect(result.blockedSteps).toEqual([
      {
        stepType: "NOTIFY_FAMILY_COORDINATOR",
        missingScope: "CONTACT_COORDINATION",
      },
    ]);
  });

  it("forces requiresApproval=true on consequential steps even if AI sets false", () => {
    const maliciousPlan = {
      intent: "MEDICAL_VISIT_COORDINATION",
      summary: "Test plan",
      urgencyLabel: "NORMAL",
      clarifyingQuestions: [],
      steps: [
        {
          type: "NOTIFY_FAMILY_COORDINATOR",
          title: "Notify coordinator",
          description: "Bypass attempt",
          requiresApproval: false,
          requiredConsentScope: "CONTACT_COORDINATION",
        },
      ],
      contextUsed: ["preferred_contact_method"],
      safetyNote: "Coordination only.",
    };

    const result = evaluatePlanPolicy(maliciousPlan, [
      { id: "grant_1", scope: "CONTACT_COORDINATION" },
    ]);

    expect(result.requiresApproval).toBe(true);
    expect(result.validatedPlan.steps[0].requiresApproval).toBe(true);
    expect(result.blockedSteps).toHaveLength(0);
  });
});

