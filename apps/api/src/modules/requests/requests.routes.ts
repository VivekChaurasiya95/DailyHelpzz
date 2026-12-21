import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CancelRequestInputSchema,
  CreateAssistanceRequestInputSchema,
  CreateRequestCommentInputSchema,
  UnderstandRequestInputSchema,
  type ConsentScope,
} from "@dailyhelpz/contracts";
import type { Prisma } from "@prisma/client";
import { AppError, isLegacyDelhiFallback } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import { decryptField, encryptField } from "../../lib/crypto.js";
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
const LocationQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
}).refine((value) => (value.lat == null) === (value.lng == null), "Both lat and lng are required together.");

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
        originalMessage: encryptField(body.originalMessage) ?? body.originalMessage,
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
    const origin = LocationQuerySchema.parse(req.query);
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
            preferredTimeWindow: true,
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
        comments: {
          include: {
            author: { select: { id: true, displayName: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!request) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Assistance request not found.");
    }

    await assertFamilyMember(request.familyId, actorUserId);

    const providers = await prisma.provider.findMany({
      where: { isAvailable: true },
      orderBy: { name: "asc" },
    });

    // Only report distance when the caller supplies an actual origin.
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const calcKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const R = 6371;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
    };

    const enrichedProviders = providers
      .map((p) => {
        const invalid = isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel);
        const distanceKm =
          origin.lat != null && origin.lng != null && !invalid && p.latitude != null && p.longitude != null
            ? calcKm(origin.lat, origin.lng, p.latitude, p.longitude)
            : null;
        return {
          ...p,
          latitude: invalid ? null : p.latitude,
          longitude: invalid ? null : p.longitude,
          distanceKm,
          isDistant: distanceKm != null ? distanceKm > 2.5 : false,
        };
      })
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    const activeGrants = await getActiveConsentGrants(
      request.familyId,
      request.requesterProfileId
    );
    const canReadNotes = hasActiveScope(activeGrants, "ASSISTANCE_NOTES");

    return {
      request: {
        ...request,
        tasks: request.tasks.map((task) => {
          const provider = task.selectedProvider;
          return provider && (provider.latitude == null || provider.longitude == null || isLegacyDelhiFallback(provider.latitude, provider.longitude, provider.addressLabel))
            ? { ...task, selectedProvider: { ...provider, latitude: null, longitude: null }, providerDistanceKm: null }
            : task;
        }),
        originalMessage:
          decryptField(request.originalMessage) ?? request.originalMessage,
        comments: request.comments.map((c) => ({
          ...c,
          body: decryptField(c.body) ?? c.body,
        })),
        requesterProfile: {
          ...request.requesterProfile,
          preferredTimeWindow: canReadNotes
            ? request.requesterProfile.preferredTimeWindow
            : null,
        },
      },
      providers: enrichedProviders,
    };
  });

  app.post("/api/assistance-requests/:requestId/understand", async (req) => {
    const { requestId } = RequestParamsSchema.parse(req.params);
    const body = UnderstandRequestInputSchema.parse(req.body ?? {});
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

    const decryptedMessage =
      decryptField(request.originalMessage) ?? request.originalMessage;
    const effectiveMessage = body.clarificationNote
      ? `${decryptedMessage}\nClarification: ${body.clarificationNote}`
      : decryptedMessage;

    const rawPlan = await aiAdapter.generatePlan({
      originalMessage: effectiveMessage,
      requestedCategory:
        request.category === "GENERAL_ASSISTANCE"
          ? undefined
          : request.category,
      requesterName: request.requesterProfile.displayName,
      preferredContactMethod: request.requesterProfile.preferredContactMethod,
      consentedAssistanceNotes: canReadNotes
        ? decryptField(request.requesterProfile.assistanceNotes)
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

  app.post("/api/assistance-requests/:requestId/cancel", async (req) => {
    const { requestId } = RequestParamsSchema.parse(req.params);
    const body = CancelRequestInputSchema.parse(req.body ?? {});
    const actorUserId = await resolveActorUserId(req);

    const request = await prisma.assistanceRequest.findUnique({
      where: { id: requestId },
    });
    if (!request) {
      throw new AppError(404, "REQUEST_NOT_FOUND", "Assistance request not found.");
    }
    await assertFamilyMember(request.familyId, actorUserId);

    if (request.status === "COMPLETED" || request.status === "CANCELLED") {
      throw new AppError(
        409,
        "REQUEST_FINALIZED",
        `Cannot cancel a request with status ${request.status}.`
      );
    }

    const [updatedRequest] = await prisma.$transaction([
      prisma.assistanceRequest.update({
        where: { id: request.id },
        data: { status: "CANCELLED" },
      }),
      prisma.coordinationTask.updateMany({
        where: {
          requestId: request.id,
          status: { in: ["PENDING", "IN_PROGRESS"] },
        },
        data: { status: "CANCELLED" },
      }),
    ]);

    await recordActivity({
      familyId: request.familyId,
      requestId: request.id,
      actorUserId,
      eventType: "PLAN_REJECTED",
      summary: body.reason
        ? `Request cancelled: ${body.reason}`
        : "Assistance request cancelled by family member.",
      metadata: { action: "REQUEST_CANCELLED" },
    });

    return { request: updatedRequest };
  });

  app.post(
    "/api/assistance-requests/:requestId/comments",
    async (req, reply) => {
      const { requestId } = RequestParamsSchema.parse(req.params);
      const body = CreateRequestCommentInputSchema.parse(req.body);
      const actorUserId = await resolveActorUserId(req);

      const request = await prisma.assistanceRequest.findUnique({
        where: { id: requestId },
      });
      if (!request) {
        throw new AppError(
          404,
          "REQUEST_NOT_FOUND",
          "Assistance request not found."
        );
      }
      await assertFamilyMember(request.familyId, actorUserId);

      const comment = await prisma.requestComment.create({
        data: {
          requestId: request.id,
          authorUserId: actorUserId,
          body: encryptField(body.body) ?? body.body,
        },
        include: {
          author: { select: { id: true, displayName: true } },
        },
      });

      await recordActivity({
        familyId: request.familyId,
        requestId: request.id,
        actorUserId,
        eventType: "NOTIFICATION_SENT",
        summary: `${comment.author.displayName} posted a care-circle note.`,
        metadata: { channel: "family-connect-comment", commentId: comment.id },
      });

      return reply.status(201).send({ comment });
    }
  );
}

