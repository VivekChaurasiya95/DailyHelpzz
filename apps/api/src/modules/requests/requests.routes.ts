import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateAssistanceRequestInputSchema,
  type ConsentScope,
} from "@dailyhelpz/contracts";
import type { Prisma } from "@prisma/client";
import { AppError } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import {
  assertFamilyMember,
  resolveActorUserId,
} from "../identity/identity.js";
import {
  getActiveConsentGrants,
  hasActiveScope,
} from "../consent/consent.service.js";
import { recordActivity } from "../activity/activity.service.js";
import { createAiPlanAdapter } from "../orchestration/ai-adapter.js";
import { evaluatePlanPolicy } from "../orchestration/policy.js";

const RequestParamsSchema = z.object({ requestId: z.string().min(1) });

export async function registerRequestRoutes(app: FastifyInstance) {
  const aiAdapter = createAiPlanAdapter();

  app.post("/api/assistance-requests", async (req, reply) => {
    const body = CreateAssistanceRequestInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(body.familyId, actorUserId);

    const profile = await prisma.memberProfile.findUnique({
      where: { id: body.requesterProfileId },
    });
    if (!profile || profile.familyId !== body.familyId) {
      throw new AppError(
        404,
        "PROFILE_NOT_FOUND",
        "Requester profile not found in this family."
      );
    }

    const request = await prisma.assistanceRequest.create({
      data: {
        familyId: body.familyId,
        requesterProfileId: body.requesterProfileId,
        category: body.category ?? "GENERAL_ASSISTANCE",
        originalMessage: body.originalMessage,
        status: "SUBMITTED",
      },
      include: {
        requesterProfile: {
          select: { id: true, displayName: true, relationshipLabel: true },
        },
      },
    });

    await recordActivity({
      familyId: body.familyId,
      requestId: request.id,
      actorUserId,
      eventType: "REQUEST_SUBMITTED",
      summary: `${profile.displayName} submitted an assistance request.`,
      metadata: { category: request.category },
    });

    return reply.status(201).send({ request });
  });

  app.get("/api/assistance-requests/:requestId", async (req) => {
    const { requestId } = RequestParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const request = await prisma.assistanceRequest.findUnique({
      where: { id: requestId },
      include: {
        requesterProfile: {
          select: {
            id: true,
            displayName: true,
            relationshipLabel: true,
            preferredContactMethod: true,
          },
        },
        plans: {
          orderBy: { version: "desc" },
          include: {
            approval: {
              include: {
                approver: { select: { id: true, displayName: true } },
              },
            },
          },
        },
        tasks: {
          include: {
            assignedToUser: { select: { id: true, displayName: true } },
            selectedProvider: true,
          },
          orderBy: { createdAt: "desc" },
        },
        activityEvents: {
          include: {
            actor: { select: { id: true, displayName: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!request) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Assistance request not found.");
    }

    await assertFamilyMember(request.familyId, actorUserId);

    const providers = await prisma.provider.findMany({
      orderBy: { name: "asc" },
    });

    return { request, providers };
  });

  app.post("/api/assistance-requests/:requestId/understand", async (req) => {
    const { requestId } = RequestParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const request = await prisma.assistanceRequest.findUnique({
      where: { id: requestId },
      include: {
        requesterProfile: true,
        plans: { orderBy: { version: "desc" }, take: 1 },
      },
    });

    if (!request) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Assistance request not found.");
    }
    await assertFamilyMember(request.familyId, actorUserId);

    await prisma.assistanceRequest.update({
      where: { id: request.id },
      data: { status: "UNDERSTANDING" },
    });

    // Enforce server-side consent filtering BEFORE passing context to AI
    const activeGrants = await getActiveConsentGrants(
      request.familyId,
      request.requesterProfileId
    );
    const canReadNotes = hasActiveScope(activeGrants, "ASSISTANCE_NOTES");

    const rawPlan = await aiAdapter.generatePlan({
      originalMessage: request.originalMessage,
      requestedCategory:
        request.category === "GENERAL_ASSISTANCE"
          ? undefined
          : request.category,
      requesterName: request.requesterProfile.displayName,
      preferredContactMethod: request.requesterProfile.preferredContactMethod,
      consentedAssistanceNotes: canReadNotes
        ? request.requesterProfile.assistanceNotes
        : null,
      availableConsentScopes: activeGrants.map((g) => g.scope),
    });

    // Deterministic policy evaluation
    const policyResult = evaluatePlanPolicy(
      rawPlan,
      activeGrants.map((g) => ({
        id: g.id,
        scope: g.scope as ConsentScope,
      }))
    );

    const nextVersion = (request.plans[0]?.version ?? 0) + 1;
    const nextStatus = policyResult.requiresApproval
      ? "AWAITING_APPROVAL"
      : "PLAN_READY";

    const [plan, updatedRequest] = await prisma.$transaction([
      prisma.assistancePlan.create({
        data: {
          requestId: request.id,
          version: nextVersion,
          summary: policyResult.validatedPlan.summary,
          steps: policyResult.validatedPlan.steps as unknown as Prisma.InputJsonValue,
          contextReferences:
            policyResult.contextReferences as unknown as Prisma.InputJsonValue,
          clarifyingQuestions:
            policyResult.validatedPlan
              .clarifyingQuestions as unknown as Prisma.InputJsonValue,
          safetyNote: policyResult.validatedPlan.safetyNote,
          requiresApproval: policyResult.requiresApproval,
        },
      }),
      prisma.assistanceRequest.update({
        where: { id: request.id },
        data: {
          category: policyResult.validatedPlan.intent,
          normalizedSummary: policyResult.validatedPlan.summary,
          urgencyLabel: policyResult.validatedPlan.urgencyLabel,
          status: nextStatus,
        },
      }),
    ]);

    await recordActivity({
      familyId: request.familyId,
      requestId: request.id,
      actorUserId,
      eventType: "PLAN_GENERATED",
      summary: `Generated v${nextVersion} assistance plan (${policyResult.validatedPlan.intent}).`,
      metadata: {
        planId: plan.id,
        adapter: aiAdapter.name,
        blockedSteps: policyResult.blockedSteps,
      },
    });

    return {
      request: updatedRequest,
      plan,
      policy: {
        requiresApproval: policyResult.requiresApproval,
        blockedSteps: policyResult.blockedSteps,
      },
    };
  });
}

