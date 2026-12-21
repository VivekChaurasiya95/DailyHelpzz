import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  ApprovePlanInputSchema,
  DispatchProviderInputSchema,
  ReassignTaskInputSchema,
  RejectPlanInputSchema,
  SimulateEmergencyInputSchema,
} from "@dailyhelpz/contracts";
import {
  AppError,
  geocodeLocationText,
  isLegacyDelhiFallback,
} from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import {
  assertFamilyMember,
  resolveActorUserId,
} from "../identity/identity.js";
import {
  buildProviderTemplate,
  resolveRequestOrigin,
} from "../identity/auth.routes.js";
import {
  getActiveConsentGrants,
  hasActiveScope,
} from "../consent/consent.service.js";
import { recordActivity } from "../activity/activity.service.js";

const PlanParamsSchema = z.object({ planId: z.string().min(1) });
const TaskParamsSchema = z.object({ taskId: z.string().min(1) });

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export async function registerCoordinationRoutes(app: FastifyInstance) {
  app.post("/api/plans/:planId/approve", async (req) => {
    const { planId } = PlanParamsSchema.parse(req.params);
    const body = ApprovePlanInputSchema.parse(req.body ?? {});
    const actorUserId = await resolveActorUserId(req);

    const plan = await prisma.assistancePlan.findUnique({
      where: { id: planId },
      include: {
        request: {
          include: {
            requesterProfile: true,
          },
        },
        approval: true,
        tasks: true,
      },
    });

    if (!plan) {
      throw new AppError(404, "PLAN_NOT_FOUND", "Assistance plan not found.");
    }

    await assertFamilyMember(plan.request.familyId, actorUserId);

    // Idempotent return if already approved
    if (plan.approval) {
      if (plan.approval.decision === "APPROVED") {
        return {
          approval: plan.approval,
          task: plan.tasks[0] ?? null,
          idempotent: true,
        };
      }
      throw new AppError(
        409,
        "PLAN_ALREADY_DECIDED",
        `Plan already has decision: ${plan.approval.decision}`
      );
    }

    // Find active coordinator or owner in family
    const coordinatorMembership =
      (await prisma.familyMembership.findFirst({
        where: {
          familyId: plan.request.familyId,
          role: "COORDINATOR",
          status: "ACTIVE",
        },
        include: { user: true },
      })) ??
      (await prisma.familyMembership.findFirst({
        where: {
          familyId: plan.request.familyId,
          role: "OWNER",
          status: "ACTIVE",
        },
        include: { user: true },
      }));

    // Verify CONTACT_COORDINATION consent before creating coordinator notification task
    // (skip only if the coordinator is submitting for themselves)
    const isSelfCoordination =
      Boolean(coordinatorMembership?.userId) &&
      plan.request.requesterProfile.userId === coordinatorMembership?.userId;

    const activeGrants = await getActiveConsentGrants(
      plan.request.familyId,
      plan.request.requesterProfileId
    );
    if (!isSelfCoordination && !hasActiveScope(activeGrants, "CONTACT_COORDINATION")) {
      throw new AppError(
        403,
        "CONSENT_REQUIRED",
        "CONTACT_COORDINATION consent is required before notifying a family coordinator."
      );
    }

    if (
      body.shareSummaryWithProvider &&
      !hasActiveScope(activeGrants, "PROVIDER_SUMMARY_SHARE")
    ) {
      throw new AppError(
        403,
        "CONSENT_REQUIRED",
        "PROVIDER_SUMMARY_SHARE consent is required before sharing a summary with a provider."
      );
    }

    const approvedSummary =
      body.approvedActionSummary ??
      `Approved coordination plan for: ${plan.summary}`;
    const idempotencyKey = `approve_${plan.id}`;

    // Auto-match the nearest best service provider only if not explicitly selected
    let resolvedProviderId = body.selectedProviderId ?? null;
    let matchedDistanceKm: number | null = null;
    if (!resolvedProviderId || (body.autoMatchNearest && !body.selectedProviderId)) {
      const categoryCandidates = await prisma.provider.findMany({
        where: { category: plan.request.category, isAvailable: true },
      });
      const candidates =
        categoryCandidates.length > 0
          ? categoryCandidates
          : await prisma.provider.findMany({ where: { isAvailable: true } });
      const locatedCandidates = candidates.filter((p) =>
        p.latitude != null && p.longitude != null &&
        !isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel)
      );

      if (locatedCandidates.length > 0) {
        if (body.latitude != null && body.longitude != null) {
          const sorted = locatedCandidates
            .map((p) => ({
              provider: p,
              dist:
                p.latitude != null && p.longitude != null
                  ? haversineKm(body.latitude!, body.longitude!, p.latitude, p.longitude)
                  : 9999,
            }))
            .sort((a, b) => a.dist - b.dist);
          resolvedProviderId = sorted[0].provider.id;
          matchedDistanceKm =
            sorted[0].dist < 9999 ? sorted[0].dist : null;
        }
      }
    } else if (resolvedProviderId && body.latitude != null && body.longitude != null) {
      const chosen = await prisma.provider.findUnique({
        where: { id: resolvedProviderId },
      });
      if (chosen?.latitude != null && chosen?.longitude != null && !isLegacyDelhiFallback(chosen.latitude, chosen.longitude, chosen.addressLabel)) {
        matchedDistanceKm = haversineKm(
          body.latitude,
          body.longitude,
          chosen.latitude,
          chosen.longitude
        );
      }
    }

    let matchedProvider = resolvedProviderId
      ? await prisma.provider.findUnique({ where: { id: resolvedProviderId } })
      : null;

    if (
      matchedProvider &&
      (matchedProvider.latitude == null ||
        matchedProvider.longitude == null ||
        isLegacyDelhiFallback(
          matchedProvider.latitude,
          matchedProvider.longitude,
          matchedProvider.addressLabel
        ))
    ) {
      const olaApiKey =
        process.env.OLA_MAPS_API_KEY ??
        process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY;
      const geocoded = matchedProvider.addressLabel
        ? await geocodeLocationText(matchedProvider.addressLabel, olaApiKey)
        : null;
      if (geocoded) {
        matchedProvider = await prisma.provider.update({
          where: { id: matchedProvider.id },
          data: { latitude: geocoded.lat, longitude: geocoded.lng },
        });
        if (body.latitude != null && body.longitude != null) {
          matchedDistanceKm = haversineKm(
            body.latitude,
            body.longitude,
            geocoded.lat,
            geocoded.lng
          );
        }
      } else {
        throw new AppError(
          422,
          "PROVIDER_LOCATION_UNAVAILABLE",
          "This provider's map location needs correction before booking. Choose another provider."
        );
      }
    }

    if (!matchedProvider) {
      resolvedProviderId = null;
      matchedDistanceKm = null;
    }

    const externalRef = `DEMO-TASK-${plan.id.slice(-6).toUpperCase()}`;
    const taskId = `ct_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
    const initialTemplate = matchedProvider
      ? buildProviderTemplate({
          taskId,
          apiBaseUrl: resolveRequestOrigin(req),
          providerName: matchedProvider.name,
          requesterName: plan.request.requesterProfile.displayName,
          summary: plan.summary,
          timeWindow: body.preferredTimeWindow,
          needsTransport: body.needsTransport,
          externalRef,
        })
      : null;

    const [approval, task] = await prisma.$transaction([
      prisma.approval.create({
        data: {
          planId: plan.id,
          approverUserId: actorUserId,
          decision: "APPROVED",
          approvedActionSummary: approvedSummary,
        },
      }),
      prisma.coordinationTask.create({
        data: {
          id: taskId,
          requestId: plan.requestId,
          planId: plan.id,
          type: "COORDINATOR_FOLLOW_UP",
          status: matchedProvider ? "PENDING" : "IN_PROGRESS",
          assignedToUserId: coordinatorMembership?.userId ?? actorUserId,
          selectedProviderId: resolvedProviderId,
          preferredTimeWindow: body.preferredTimeWindow ?? null,
          needsTransport: body.needsTransport ?? false,
          externalReference: externalRef,
          providerStatus: matchedProvider ? "PENDING_ACCEPTANCE" : "NOT_SENT",
          initialTemplate,
          providerDistanceKm: matchedDistanceKm,
          smsSentAt: matchedProvider ? new Date() : null,
          idempotencyKey,
        },
        include: {
          assignedToUser: { select: { id: true, displayName: true } },
          selectedProvider: true,
        },
      }),
      prisma.assistanceRequest.update({
        where: { id: plan.requestId },
        data: { status: "IN_PROGRESS" },
      }),
    ]);

    if (task.selectedProvider) {
      await recordActivity({
        familyId: plan.request.familyId,
        requestId: plan.requestId,
        actorUserId: null,
        eventType: "TASK_CREATED",
        summary: `Auto-matched nearest ${task.selectedProvider.serviceTag} provider: ${task.selectedProvider.name} (${task.selectedProvider.phoneLabel}${matchedDistanceKm != null ? `, ${matchedDistanceKm} km away` : ""}).`,
        metadata: {
          providerId: task.selectedProvider.id,
          distanceKm: matchedDistanceKm,
        },
      });
    }

    await recordActivity({
      familyId: plan.request.familyId,
      requestId: plan.requestId,
      actorUserId,
      eventType: "PLAN_APPROVED",
      summary: approvedSummary,
      metadata: { planId: plan.id, approvalId: approval.id },
    });

    await recordActivity({
      familyId: plan.request.familyId,
      requestId: plan.requestId,
      actorUserId,
      eventType: "TASK_CREATED",
      summary: `Created coordination task assigned to ${
        coordinatorMembership?.user.displayName ?? "family coordinator"
      }.`,
      metadata: {
        taskId: task.id,
        selectedProviderId: body.selectedProviderId ?? null,
        needsTransport: body.needsTransport ?? false,
      },
    });

    await recordActivity({
      familyId: plan.request.familyId,
      requestId: plan.requestId,
      actorUserId: null,
      eventType: "NOTIFICATION_SENT",
      summary: `In-app demo notification delivered to ${
        coordinatorMembership?.user.displayName ?? "coordinator"
      }.`,
      metadata: { channel: "in-app-demo", taskId: task.id },
    });

    if (body.shareSummaryWithProvider && body.selectedProviderId) {
      await recordActivity({
        familyId: plan.request.familyId,
        requestId: plan.requestId,
        actorUserId,
        eventType: "NOTIFICATION_SENT",
        summary:
          "Shared approved non-medical scheduling summary with selected demo provider.",
        metadata: {
          channel: "provider-summary-demo",
          providerId: body.selectedProviderId,
          taskId: task.id,
        },
      });
    }

    return { approval, task, idempotent: false };
  });

  app.post("/api/plans/:planId/reject", async (req) => {
    const { planId } = PlanParamsSchema.parse(req.params);
    const body = RejectPlanInputSchema.parse(req.body ?? {});
    const actorUserId = await resolveActorUserId(req);

    const plan = await prisma.assistancePlan.findUnique({
      where: { id: planId },
      include: { request: true, approval: true },
    });

    if (!plan) {
      throw new AppError(404, "PLAN_NOT_FOUND", "Assistance plan not found.");
    }
    await assertFamilyMember(plan.request.familyId, actorUserId);

    if (plan.approval) {
      throw new AppError(
        409,
        "PLAN_ALREADY_DECIDED",
        `Plan already has decision: ${plan.approval.decision}`
      );
    }

    const summary = body.reason
      ? `Plan rejected: ${body.reason}`
      : "Plan rejected by family member.";

    const [approval] = await prisma.$transaction([
      prisma.approval.create({
        data: {
          planId: plan.id,
          approverUserId: actorUserId,
          decision: "REJECTED",
          approvedActionSummary: summary,
        },
      }),
      prisma.assistanceRequest.update({
        where: { id: plan.requestId },
        data: { status: "REJECTED" },
      }),
    ]);

    await recordActivity({
      familyId: plan.request.familyId,
      requestId: plan.requestId,
      actorUserId,
      eventType: "PLAN_REJECTED",
      summary,
      metadata: { planId: plan.id },
    });

    return { approval };
  });

  app.post("/api/coordination-tasks/:taskId/claim", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true },
    });

    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);

    const actor = await prisma.user.findUnique({ where: { id: actorUserId } });
    const updatedTask = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
        assignedToUserId: actorUserId,
        status: task.status === "PENDING" ? "IN_PROGRESS" : task.status,
      },
      include: {
        assignedToUser: { select: { id: true, displayName: true } },
        selectedProvider: true,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "TASK_CLAIMED",
      summary: `${actor?.displayName ?? "Family member"} claimed the coordination task.`,
      metadata: { taskId: task.id },
    });

    return { task: updatedTask };
  });


  app.post("/api/coordination-tasks/:taskId/reassign", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const body = ReassignTaskInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true },
    });

    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);
    await assertFamilyMember(task.request.familyId, body.assigneeUserId);

    const assignee = await prisma.user.findUnique({
      where: { id: body.assigneeUserId },
    });

    const updatedTask = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
        assignedToUserId: body.assigneeUserId,
      },
      include: {
        assignedToUser: { select: { id: true, displayName: true } },
        selectedProvider: true,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "TASK_REASSIGNED",
      summary: `Reassigned coordination task to backup contact ${
        assignee?.displayName ?? body.assigneeUserId
      }${body.reason ? ` (${body.reason})` : ""}.`,
      metadata: { taskId: task.id, assigneeUserId: body.assigneeUserId },
    });

    return { task: updatedTask };
  });


  app.post("/api/coordination-tasks/:taskId/sms-sent", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true, selectedProvider: true },
    });
    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);

    const updatedTask = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: { smsSentAt: new Date() },
      include: {
        assignedToUser: { select: { id: true, displayName: true } },
        selectedProvider: true,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "SMS_SENT",
      summary: `Sent booking SMS to ${
        task.selectedProvider?.name ?? "service provider"
      } (${task.selectedProvider?.phoneLabel ?? "N/A"}).`,
      metadata: { taskId: task.id, providerId: task.selectedProviderId },
    });

    return { task: updatedTask };
  });


  app.post("/api/coordination-tasks/:taskId/confirm-sms", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true, selectedProvider: true },
    });
    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);

    const updatedTask = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
        smsSentAt: task.smsSentAt ?? new Date(),
        smsConfirmedAt: new Date(),
      },
      include: {
        assignedToUser: { select: { id: true, displayName: true } },
        selectedProvider: true,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "SMS_CONFIRMED",
      summary: `SMS booking confirmed with ${
        task.selectedProvider?.name ?? "service provider"
      }. In-app dialer call is now unlocked.`,
      metadata: { taskId: task.id },
    });

    return { task: updatedTask };
  });


  app.post("/api/coordination-tasks/:taskId/call", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true, selectedProvider: true },
    });
    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);

    if (!task.smsConfirmedAt) {
      throw new AppError(
        409,
        "SMS_CONFIRMATION_REQUIRED",
        "Confirm the SMS booking details before initiating the call."
      );
    }

    const updatedTask = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: { callInitiatedAt: new Date() },
      include: {
        assignedToUser: { select: { id: true, displayName: true } },
        selectedProvider: true,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "CALL_INITIATED",
      summary: `Initiated 404-style dialer call to ${
        task.selectedProvider?.name ?? "service provider"
      } (${task.selectedProvider?.phoneLabel ?? "N/A"}).`,
      metadata: { taskId: task.id, phone: task.selectedProvider?.phoneLabel },
    });

    return { task: updatedTask };
  });


  app.post("/api/coordination-tasks/:taskId/complete", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true },
    });

    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);

    const [updatedTask] = await prisma.$transaction([
      prisma.coordinationTask.update({
        where: { id: task.id },
        data: { status: "COMPLETED" },
      }),
      prisma.assistanceRequest.update({
        where: { id: task.requestId },
        data: { status: "COMPLETED" },
      }),
    ]);

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "TASK_COMPLETED",
      summary: "Coordination task marked as completed.",
      metadata: { taskId: task.id },
    });

    return { task: updatedTask };
  });


  app.post("/api/coordination-tasks/:taskId/dispatch", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const body = DispatchProviderInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: {
        request: { include: { requesterProfile: true } },
      },
    });
    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    await assertFamilyMember(task.request.familyId, actorUserId);

    const provider = await prisma.provider.findUnique({
      where: { id: body.providerId },
    });
    if (!provider) {
      throw new AppError(404, "PROVIDER_NOT_FOUND", "Provider not found.");
    }

    const template = [
      `DailyHelpz Request (${task.externalReference ?? task.id.slice(-6).toUpperCase()})`,
      `To: ${provider.name}`,
      `For: ${task.request.requesterProfile.displayName}`,
      `Need: ${task.request.normalizedSummary ?? "Family assistance coordination"}`,
      `Window: ${body.preferredTimeWindow ?? task.preferredTimeWindow ?? "Flexible"}`,
      `Transport: ${
        (body.needsTransport ?? task.needsTransport)
          ? "Pickup/transport needed"
          : "Not needed"
      }`,
      `Please Accept or Decline in your DailyHelpz Provider Portal.`,
    ].join("\n");

    const updated = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
        selectedProviderId: provider.id,
        preferredTimeWindow:
          body.preferredTimeWindow ?? task.preferredTimeWindow,
        needsTransport: body.needsTransport ?? task.needsTransport,
        providerStatus: "PENDING_ACCEPTANCE",
        initialTemplate: template,
        smsSentAt: new Date(),
        smsConfirmedAt: null,
      },
      include: {
        assignedToUser: { select: { id: true, displayName: true } },
        selectedProvider: true,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "NOTIFICATION_SENT",
      summary: `Dispatched initial request template to ${provider.name} via In-App Portal + ${body.channel}.`,
      metadata: {
        taskId: task.id,
        providerId: provider.id,
        channel: body.channel,
      },
    });

    return { task: updated, template };
  });

  app.post("/api/coordination-tasks/:taskId/review", async (req) => {
    const { taskId } = TaskParamsSchema.parse(req.params);
    const body = z
      .object({
        rating: z.number().int().min(1).max(5),
        comment: z.string().trim().max(500).optional(),
      })
      .parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: {
        request: true,
        selectedProvider: true,
      },
    });
    if (!task) {
      throw new AppError(404, "TASK_NOT_FOUND", "Coordination task not found.");
    }
    if (!task.selectedProviderId || !task.selectedProvider) {
      throw new AppError(
        400,
        "NO_PROVIDER",
        "No service provider is assigned to this task yet."
      );
    }

    await assertFamilyMember(task.request.familyId, actorUserId);

    const author = await prisma.user.findUnique({
      where: { id: actorUserId },
      select: { displayName: true },
    });

    const review = await prisma.providerReview.upsert({
      where: { taskId: task.id },
      update: {
        rating: body.rating,
        comment: body.comment?.trim() || null,
      },
      create: {
        providerId: task.selectedProviderId,
        taskId: task.id,
        authorUserId: actorUserId,
        authorName: author?.displayName ?? "Family Member",
        rating: body.rating,
        comment: body.comment?.trim() || null,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId,
      eventType: "NOTIFICATION_SENT",
      summary: `Rated ${task.selectedProvider.name} ${body.rating}/5 stars.`,
      metadata: {
        taskId: task.id,
        providerId: task.selectedProviderId,
        rating: body.rating,
      },
    });

    return { review };
  });

  // P1: Controlled 404Error Emergency Simulation (explicitly demo-only)
  app.post("/api/emergency-simulation", async (req) => {
    const body = SimulateEmergencyInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(body.familyId, actorUserId);

    if (!body.confirmedContactShare) {
      throw new AppError(
        400,
        "CONFIRMATION_REQUIRED",
        "Explicit confirmation is required before running the emergency contact simulation."
      );
    }

    const activeGrants = await getActiveConsentGrants(
      body.familyId,
      body.requesterProfileId
    );
    const canShareLocation =
      body.includeLocationIfConsented &&
      hasActiveScope(activeGrants, "LOCATION_SHARE");

    const contacts = await prisma.memberProfile.findMany({
      where: {
        familyId: body.familyId,
        id: { not: body.requesterProfileId },
      },
      select: {
        id: true,
        displayName: true,
        relationshipLabel: true,
        emergencyContactPhone: true,
      },
    });

    await recordActivity({
      familyId: body.familyId,
      actorUserId,
      eventType: "EMERGENCY_SIMULATION_TRIGGERED",
      summary:
        "Demo simulation: 404Error urgent-concern escalation previewed (no real emergency call placed).",
      metadata: {
        isDemoSimulation: true,
        locationIncluded: canShareLocation,
        notifiedContacts: contacts.map((c) => c.displayName),
      },
    });

    return {
      isDemoSimulation: true,
      guidance:
        "DEMO SIMULATION ONLY: No real emergency call was placed. In a real emergency, contact local emergency services (e.g., 911 / 112) immediately.",
      locationShared: canShareLocation,
      simulatedContactsNotified: contacts,
      timestamp: new Date().toISOString(),
    };
  });
}

