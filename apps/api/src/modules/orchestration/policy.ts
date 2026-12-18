import {
  AssistancePlanOutputSchema,
  type AssistancePlanOutput,
  type ConsentScope,
  type PlanStep,
} from "@dailyhelpz/contracts";

export interface ActiveGrantRef {
  id: string;
  scope: ConsentScope;
}

export interface PolicyEvaluationResult {
  validatedPlan: AssistancePlanOutput;
  requiresApproval: boolean;
  blockedSteps: Array<{ stepType: string; missingScope: ConsentScope }>;
  contextReferences: Array<{
    grantId?: string;
    scope: string;
    label: string;
  }>;
}

const CONSEQUENTIAL_STEP_TYPES = new Set([
  "NOTIFY_FAMILY_COORDINATOR",
  "SHARE_SUMMARY_WITH_PROVIDER",
]);

/**
 * Deterministic server-side policy engine.
 * AI output is treated as untrusted input: validated against Zod schema,
 * checked against active ConsentGrants, and forced through approval rules.
 */
export function evaluatePlanPolicy(
  rawPlan: unknown,
  activeGrants: ActiveGrantRef[]
): PolicyEvaluationResult {
  const parsed = AssistancePlanOutputSchema.parse(rawPlan);
  const activeScopeMap = new Map<ConsentScope, string>();
  for (const g of activeGrants) {
    activeScopeMap.set(g.scope, g.id);
  }

  const blockedSteps: Array<{ stepType: string; missingScope: ConsentScope }> =
    [];

  const enforcedSteps: PlanStep[] = parsed.steps.map((step) => {
    // Enforce mandatory approval on consequential steps regardless of what AI claimed
    const mustApprove =
      step.requiresApproval || CONSEQUENTIAL_STEP_TYPES.has(step.type);

    if (
      step.requiredConsentScope &&
      !activeScopeMap.has(step.requiredConsentScope)
    ) {
      blockedSteps.push({
        stepType: step.type,
        missingScope: step.requiredConsentScope,
      });
    }

    return {
      ...step,
      requiresApproval: mustApprove,
    };
  });

  // Filter contextUsed to only reference scopes that are actually consented
  const filteredContextUsed = parsed.contextUsed.filter((entry) => {
    if (entry.includes("assistance_notes")) {
      return activeScopeMap.has("ASSISTANCE_NOTES");
    }
    return true;
  });

  const contextReferences: Array<{
    grantId?: string;
    scope: string;
    label: string;
  }> = filteredContextUsed.map((label) => {
    if (label.includes("assistance_notes")) {
      return {
        grantId: activeScopeMap.get("ASSISTANCE_NOTES"),
        scope: "ASSISTANCE_NOTES",
        label,
      };
    }
    return {
      scope: "BASIC_PROFILE",
      label,
    };
  });

  const validatedPlan: AssistancePlanOutput = {
    ...parsed,
    steps: enforcedSteps,
    contextUsed: filteredContextUsed,
  };

  return {
    validatedPlan,
    requiresApproval: enforcedSteps.some((s) => s.requiresApproval),
    blockedSteps,
    contextReferences,
  };
}

