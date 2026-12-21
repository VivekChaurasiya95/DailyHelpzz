import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateFamilyInputSchema,
  JoinFamilyInputSchema,
  LoginInputSchema,
  ProviderRespondInputSchema,
  ProviderSignupInputSchema,
  UpdateMemberRoleInputSchema,
  UpdateProviderContactSchema,
  UserSignupInputSchema,
} from "@dailyhelpz/contracts";
import { AppError, geocodeLocationText, isLegacyDelhiFallback } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import {
  signActionLink,
  signSessionToken,
  verifyActionLink,
} from "../../lib/crypto.js";
import {
  assertFamilyMember,
  resolveActorProviderId,
  resolveActorUserId,
} from "./identity.js";
import { recordActivity } from "../activity/activity.service.js";

function generateInviteCode(): string {
  return `DHZ-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function resolveRequestOrigin(req: {
  headers: Record<string, string | string[] | undefined>;
  protocol?: string;
}): string {
  const envUrl = process.env.API_BASE_URL?.trim();
  if (envUrl && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  const forwardedHost = req.headers["x-forwarded-host"];
  const host =
    (typeof forwardedHost === "string"
      ? forwardedHost.split(",")[0].trim()
      : undefined) ??
    (typeof req.headers.host === "string" ? req.headers.host : undefined);
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto =
    typeof protoHeader === "string"
      ? protoHeader.split(",")[0].trim()
      : req.protocol ?? "https";
  if (host) return `${proto}://${host}`;
  return envUrl || "http://localhost:3001";
}

export function buildProviderTemplate(params: {
  taskId?: string;
  apiBaseUrl?: string;
  providerName: string;
  requesterName: string;
  summary: string;
  timeWindow?: string | null;
  needsTransport?: boolean;
  externalRef?: string | null;
}) {
  const lines = [
    `DailyHelpz Request (${params.externalRef ?? "NEW"})`,
    `To: ${params.providerName}`,
    `For: ${params.requesterName}`,
    `Need: ${params.summary}`,
    `Window: ${params.timeWindow || "Flexible"}`,
    `Transport: ${params.needsTransport ? "Pickup/transport needed" : "Not needed"}`,
  ];
  if (params.taskId && params.apiBaseUrl) {
    const acceptSig = signActionLink(params.taskId, "ACCEPTED");
    const declineSig = signActionLink(params.taskId, "DECLINED");
    lines.push(
      `Accept: ${params.apiBaseUrl}/api/provider-portal/tasks/${params.taskId}/quick-respond?decision=ACCEPTED&sig=${acceptSig}`,
      `Decline: ${params.apiBaseUrl}/api/provider-portal/tasks/${params.taskId}/quick-respond?decision=DECLINED&sig=${declineSig}`
    );
  } else {
    lines.push(`Please Accept or Decline in your DailyHelpz Provider Portal.`);
  }
  return lines.join("\n");
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sanitizeProvider<T extends { passwordHash?: string | null; latitude?: number | null; longitude?: number | null; addressLabel?: string }>(p: T) {
  const { passwordHash: _ph, ...rest } = p;
  return isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel ?? "")
    ? { ...rest, latitude: null, longitude: null }
    : rest;
}

const ProviderTaskParamsSchema = z.object({ taskId: z.string().min(1) });

export async function registerAuthRoutes(app: FastifyInstance) {
  // ---------------- FAMILY USER AUTH ----------------

  app.post("/api/auth/user/signup", async (req, reply) => {
    const body = UserSignupInputSchema.parse(req.body);
    const existing = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase() },
    });
    if (existing) {
      throw new AppError(
        409,
        "EMAIL_TAKEN",
        "An account with this email already exists."
      );
    }

    const user = await prisma.user.create({
      data: {
        displayName: body.displayName,
        email: body.email.toLowerCase(),
        passwordHash: hashPassword(body.password),
      },
      select: { id: true, displayName: true, email: true },
    });

    const effectiveFamilyName =
      body.familyName?.trim() || `${body.displayName}'s Family`;

    const family = await prisma.family.create({
      data: {
        name: effectiveFamilyName,
        inviteCode: generateInviteCode(),
      },
    });
    await prisma.familyMembership.create({
      data: {
        familyId: family.id,
        userId: user.id,
        role: "OWNER",
        status: "ACTIVE",
      },
    });
    const profile = await prisma.memberProfile.create({
      data: {
        familyId: family.id,
        userId: user.id,
        displayName: user.displayName,
        relationshipLabel: body.relationshipLabel ?? "Family Owner",
        preferredContactMethod: body.preferredContactMethod ?? "In-app & SMS",
      },
    });
    await prisma.consentGrant.createMany({
      data: [
        {
          familyId: family.id,
          subjectProfileId: profile.id,
          granteeUserId: user.id,
          scope: "CONTACT_COORDINATION",
          purpose: "Coordinate family assistance requests and bookings.",
          status: "GRANTED",
        },
        {
          familyId: family.id,
          subjectProfileId: profile.id,
          granteeUserId: user.id,
          scope: "ASSISTANCE_NOTES",
          purpose: "Use scheduling preferences for assistance planning.",
          status: "GRANTED",
        },
      ],
    });

    return reply.status(201).send({
      role: "FAMILY_USER",
      token: signSessionToken(user.id, "FAMILY_USER"),
      user,
      family: {
        id: family.id,
        name: family.name,
        inviteCode: family.inviteCode,
      },
      profileId: profile.id,
    });
  });

  app.post("/api/auth/user/login", async (req) => {
    const body = LoginInputSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase() },
      include: {
        memberships: {
          where: { status: "ACTIVE" },
          include: { family: true },
        },
        profiles: { select: { id: true, familyId: true } },
      },
    });

    if (!user || !user.passwordHash || !verifyPassword(body.password, user.passwordHash)) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid email or password."
      );
    }

    const primaryFamily = user.memberships[0]?.family ?? null;
    const primaryProfile =
      user.profiles.find((p) => p.familyId === primaryFamily?.id) ?? null;

    return {
      role: "FAMILY_USER",
      token: signSessionToken(user.id, "FAMILY_USER"),
      user: { id: user.id, displayName: user.displayName, email: user.email },
      family: primaryFamily,
      families: user.memberships.map((m) => ({
        id: m.family.id,
        name: m.family.name,
        inviteCode: m.family.inviteCode,
        role: m.role,
      })),
      profileId: primaryProfile?.id ?? null,
    };
  });

  app.post("/api/families/join", async (req) => {
    const body = JoinFamilyInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const family = await prisma.family.findFirst({
      where: { inviteCode: body.inviteCode.trim().toUpperCase() },
    });
    if (!family) {
      throw new AppError(404, "INVALID_INVITE_CODE", "Family invite code not found.");
    }

    const user = await prisma.user.findUnique({ where: { id: actorUserId } });
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }

    await prisma.familyMembership.upsert({
      where: { familyId_userId: { familyId: family.id, userId: actorUserId } },
      update: { status: "ACTIVE" },
      create: {
        familyId: family.id,
        userId: actorUserId,
        role: "MEMBER",
        status: "ACTIVE",
      },
    });

    let profile = await prisma.memberProfile.findFirst({
      where: { familyId: family.id, userId: actorUserId },
    });
    if (!profile) {
      profile = await prisma.memberProfile.create({
        data: {
          familyId: family.id,
          userId: actorUserId,
          displayName: user.displayName,
          relationshipLabel: "Family Member",
          preferredContactMethod: "In-app notification",
        },
      });
    }

    await recordActivity({
      familyId: family.id,
      actorUserId,
      eventType: "NOTIFICATION_SENT",
      summary: `${user.displayName} joined ${family.name} via invite code.`,
      metadata: { familyId: family.id },
    });

    return {
      family: { id: family.id, name: family.name, inviteCode: family.inviteCode },
      profileId: profile.id,
    };
  });

  app.patch(
    "/api/families/:familyId/members/:membershipId/role",
    async (req) => {
      const { familyId, membershipId } = z
        .object({ familyId: z.string().min(1), membershipId: z.string().min(1) })
        .parse(req.params);
      const body = UpdateMemberRoleInputSchema.parse(req.body);
      const actorUserId = await resolveActorUserId(req);

      const actorMembership = await assertFamilyMember(familyId, actorUserId);
      if (actorMembership.role !== "OWNER") {
        throw new AppError(
          403,
          "OWNER_REQUIRED",
          "Only a family OWNER can change member roles."
        );
      }

      const target = await prisma.familyMembership.findUnique({
        where: { id: membershipId },
        include: { user: true },
      });
      if (!target || target.familyId !== familyId) {
        throw new AppError(404, "MEMBERSHIP_NOT_FOUND", "Family membership not found.");
      }

      const updated = await prisma.familyMembership.update({
        where: { id: membershipId },
        data: { role: body.role },
      });

      await recordActivity({
        familyId,
        actorUserId,
        eventType: "NOTIFICATION_SENT",
        summary: `Updated ${target.user.displayName}'s family role to ${body.role}.`,
        metadata: { membershipId, role: body.role },
      });

      return { membership: updated };
    }
  );

  app.post("/api/families", async (req, reply) => {
    const body = CreateFamilyInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const user = await prisma.user.findUnique({ where: { id: actorUserId } });
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }

    const family = await prisma.family.create({
      data: {
        name: body.name,
        inviteCode: generateInviteCode(),
      },
    });

    await prisma.familyMembership.create({
      data: {
        familyId: family.id,
        userId: user.id,
        role: "OWNER",
        status: "ACTIVE",
      },
    });

    const profile = await prisma.memberProfile.create({
      data: {
        familyId: family.id,
        userId: user.id,
        displayName: user.displayName,
        relationshipLabel: body.relationshipLabel ?? "Family Owner",
        preferredContactMethod: "In-app & SMS",
      },
    });

    await prisma.consentGrant.createMany({
      data: [
        {
          familyId: family.id,
          subjectProfileId: profile.id,
          granteeUserId: user.id,
          scope: "CONTACT_COORDINATION",
          purpose: "Coordinate family assistance requests and bookings.",
          status: "GRANTED",
        },
        {
          familyId: family.id,
          subjectProfileId: profile.id,
          granteeUserId: user.id,
          scope: "ASSISTANCE_NOTES",
          purpose: "Use scheduling preferences for assistance planning.",
          status: "GRANTED",
        },
      ],
    });

    return reply.status(201).send({
      family,
      profileId: profile.id,
    });
  });

  // ---------------- SERVICE PROVIDER AUTH & PORTAL ----------------

  app.post("/api/auth/provider/signup", async (req, reply) => {
    const body = ProviderSignupInputSchema.parse(req.body);
    const emailLower = body.email.toLowerCase();
    const existing = await prisma.provider.findUnique({
      where: { email: emailLower },
    });

    const profileData = {
      name: body.name,
      email: emailLower,
      passwordHash: hashPassword(body.password),
      phoneLabel: body.phoneLabel,
      category: body.category,
      serviceTag: body.serviceTag,
      addressLabel: body.addressLabel,
      serviceArea: body.serviceArea ?? "Local neighborhood (5 km radius)",
      operatingHours: body.operatingHours ?? "8:00 AM - 8:00 PM",
      hourlyRateLabel:
        body.hourlyRateLabel ?? "Standard visit fee (confirm via SMS)",
      bio: body.bio ?? "Verified family care service provider.",
      isDemoData: false,
      availabilityLabel: `${body.operatingHours ?? "8:00 AM - 8:00 PM"} · SMS + Call`,
    };

    const olaApiKey =
      process.env.OLA_MAPS_API_KEY ?? process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY;
    const geocoded = await geocodeLocationText(body.addressLabel, olaApiKey);
    if (!geocoded) {
      throw new AppError(422, "ADDRESS_NOT_FOUND", "Could not place this service address on the map. Add a landmark, city, and state, then try again.");
    }

    if (existing) {
      // Allow claiming/updating one of the 4 seeded demo providers during live demos
      if (existing.id.startsWith("prov_")) {
        const updated = await prisma.provider.update({
          where: { id: existing.id },
          data: {
            ...profileData,
            latitude: geocoded.lat,
            longitude: geocoded.lng,
          },
        });
        return reply.status(200).send({
          role: "SERVICE_PROVIDER",
          token: signSessionToken(updated.id, "SERVICE_PROVIDER"),
          provider: sanitizeProvider(updated),
        });
      }
      throw new AppError(
        409,
        "EMAIL_TAKEN",
        "A service provider with this email already exists."
      );
    }

    const provider = await prisma.provider.create({
      data: {
        ...profileData,
        latitude: geocoded.lat,
        longitude: geocoded.lng,
      },
    });

    return reply.status(201).send({
      role: "SERVICE_PROVIDER",
      token: signSessionToken(provider.id, "SERVICE_PROVIDER"),
      provider: sanitizeProvider(provider),
    });
  });

  app.post("/api/auth/provider/login", async (req) => {
    const body = LoginInputSchema.parse(req.body);
    const provider = await prisma.provider.findUnique({
      where: { email: body.email.toLowerCase() },
    });

    if (
      !provider ||
      !provider.passwordHash ||
      !verifyPassword(body.password, provider.passwordHash)
    ) {
      throw new AppError(
        401,
        "INVALID_CREDENTIALS",
        "Invalid provider email or password."
      );
    }

    return {
      role: "SERVICE_PROVIDER",
      token: signSessionToken(provider.id, "SERVICE_PROVIDER"),
      provider: sanitizeProvider(provider),
    };
  });

  app.get("/api/provider-portal/me", async (req) => {
    const providerId = await resolveActorProviderId(req);

    const provider = await prisma.provider.findUnique({
      where: { id: providerId },
      include: {
        tasks: {
          include: {
            request: {
              select: {
                id: true,
                category: true,
                originalMessage: true,
                normalizedSummary: true,
                status: true,
                requesterProfile: {
                  select: { displayName: true, relationshipLabel: true },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 50,
        },
        reviews: {
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!provider) {
      throw new AppError(404, "PROVIDER_NOT_FOUND", "Service provider not found.");
    }

    const mappedTasks = provider.tasks.map((task) => ({
      ...task,
      providerDistanceKm:
        provider.latitude == null ||
        provider.longitude == null ||
        isLegacyDelhiFallback(
          provider.latitude,
          provider.longitude,
          provider.addressLabel
        )
          ? null
          : task.providerDistanceKm,
    }));

    const pendingNotifications = mappedTasks
      .filter(
        (t) =>
          !t.smsConfirmedAt &&
          t.providerStatus !== "ACCEPTED" &&
          t.providerStatus !== "DECLINED"
      )
      .map((t) => ({
        id: `notif_${t.id}`,
        taskId: t.id,
        requesterName: t.request.requesterProfile.displayName,
        relationshipLabel: t.request.requesterProfile.relationshipLabel,
        category: t.request.category,
        summary: t.request.normalizedSummary ?? t.request.originalMessage,
        preferredTimeWindow: t.preferredTimeWindow,
        distanceKm: t.providerDistanceKm,
        createdAt: t.createdAt,
        isUnread: true,
      }));

    const completedCount = mappedTasks.filter(
      (t) => t.status === "COMPLETED" || t.request.status === "COMPLETED"
    ).length;
    const acceptedCount = mappedTasks.filter(
      (t) => t.providerStatus === "ACCEPTED" || Boolean(t.smsConfirmedAt)
    ).length;

    const reviewCount = provider.reviews.length;
    const averageRating =
      reviewCount > 0
        ? Number(
            (
              provider.reviews.reduce((sum, r) => sum + r.rating, 0) /
              reviewCount
            ).toFixed(1)
          )
        : null;

    return {
      provider: {
        ...sanitizeProvider(provider),
        tasks: mappedTasks,
      },
      insights: {
        totalRequests: mappedTasks.length,
        pendingCount: pendingNotifications.length,
        acceptedCount,
        completedCount,
        averageRating,
        reviewCount,
      },
      notifications: pendingNotifications,
      reviews: provider.reviews,
    };
  });

  app.patch("/api/provider-portal/me", async (req) => {
    const providerId = await resolveActorProviderId(req);
    const body = UpdateProviderContactSchema.parse(req.body);

    let geocoded: { lat: number; lng: number } | null = null;
    if (body.addressLabel) {
      const olaApiKey =
        process.env.OLA_MAPS_API_KEY ??
        process.env.EXPO_PUBLIC_OLA_MAPS_API_KEY;
      geocoded = await geocodeLocationText(body.addressLabel, olaApiKey);
      if (!geocoded) {
        throw new AppError(422, "ADDRESS_NOT_FOUND", "Could not place this service address on the map. Add a landmark, city, and state, then try again.");
      }
    }

    const updated = await prisma.provider.update({
      where: { id: providerId },
      data: {
        phoneLabel: body.phoneLabel,
        ...(body.addressLabel ? { addressLabel: body.addressLabel } : {}),
        ...(body.serviceArea !== undefined ? { serviceArea: body.serviceArea } : {}),
        ...(geocoded
          ? { latitude: geocoded.lat, longitude: geocoded.lng }
          : {}),
        ...(body.operatingHours !== undefined
          ? {
              operatingHours: body.operatingHours,
              availabilityLabel: `${body.operatingHours} · SMS + Call`,
            }
          : {}),
        ...(body.hourlyRateLabel !== undefined
          ? { hourlyRateLabel: body.hourlyRateLabel }
          : {}),
        ...(body.bio !== undefined ? { bio: body.bio } : {}),
        ...(body.isAvailable !== undefined
          ? { isAvailable: body.isAvailable }
          : {}),
      },
    });

    return { provider: sanitizeProvider(updated) };
  });

  async function processProviderTaskResponse(params: {
    taskId: string;
    providerId: string;
    decision: "ACCEPTED" | "DECLINED";
    reason?: string;
    apiBaseUrl: string;
  }) {
    const { taskId, providerId, decision, reason, apiBaseUrl } = params;
    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: {
        request: { include: { requesterProfile: true } },
        selectedProvider: true,
      },
    });
    if (!task || task.selectedProviderId !== providerId) {
      throw new AppError(
        404,
        "TASK_NOT_FOUND",
        "Task not found for this provider."
      );
    }

    if (decision === "ACCEPTED") {
      const updated = await prisma.$transaction(async (tx) => {
        const nextTask = await tx.coordinationTask.update({
          where: { id: task.id },
          data: {
            providerStatus: "ACCEPTED",
            providerRespondedAt: new Date(),
            smsSentAt: task.smsSentAt ?? new Date(),
            smsConfirmedAt: new Date(),
            status: "IN_PROGRESS",
          },
          include: { selectedProvider: true },
        });
        await tx.assistanceRequest.update({
          where: { id: task.requestId },
          data: { status: "IN_PROGRESS" },
        });
        return nextTask;
      });

      await recordActivity({
        familyId: task.request.familyId,
        requestId: task.requestId,
        actorUserId: null,
        eventType: "NOTIFICATION_SENT",
        summary: `${
          task.selectedProvider?.name ?? "Service provider"
        } accepted the request and connected with ${
          task.request.requesterProfile.displayName
        }.`,
        metadata: {
          channel: "provider-accept",
          providerId,
          taskId: task.id,
        },
      });

      return { task: updated, reassignedProvider: null };
    }

    const prevRejected = Array.isArray(task.rejectedProviderIds)
      ? (task.rejectedProviderIds as string[])
      : [];
    const nextRejected = Array.from(new Set([...prevRejected, providerId]));

    const candidates = await prisma.provider.findMany({
      where: {
        id: { notIn: nextRejected },
        isAvailable: true,
      },
      orderBy: { name: "asc" },
    });

    const categoryMatch = candidates.filter(
      (p) => p.category === task.request.category
    );
    const pool = categoryMatch.length > 0 ? categoryMatch : candidates;

    if (pool.length === 0) {
      const updated = await prisma.$transaction(async (tx) => {
        const nextTask = await tx.coordinationTask.update({
          where: { id: task.id },
          data: {
            providerStatus: "DECLINED",
            providerRespondedAt: new Date(),
            rejectedProviderIds: nextRejected,
            status: "PENDING",
          },
        });
        await tx.assistanceRequest.update({
          where: { id: task.requestId },
          data: { status: "NEEDS_REVIEW" },
        });
        return nextTask;
      });

      await recordActivity({
        familyId: task.request.familyId,
        requestId: task.requestId,
        actorUserId: null,
        eventType: "NOTIFICATION_SENT",
        summary: `${
          task.selectedProvider?.name ?? "Provider"
        } declined and no alternate providers remain. Coordinator review needed.`,
        metadata: { taskId: task.id, rejectedProviderIds: nextRejected },
      });

      return { task: updated, reassignedProvider: null };
    }

    const nextProvider = pool[0];
    const nextTemplate = buildProviderTemplate({
      taskId: task.id,
      apiBaseUrl,
      providerName: nextProvider.name,
      requesterName: task.request.requesterProfile.displayName,
      summary:
        task.request.normalizedSummary ?? "Family assistance coordination",
      timeWindow: task.preferredTimeWindow,
      needsTransport: task.needsTransport,
      externalRef: task.externalReference,
    });

    const updated = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
        selectedProviderId: nextProvider.id,
        providerStatus: "PENDING_ACCEPTANCE",
        providerRespondedAt: new Date(),
        rejectedProviderIds: nextRejected,
        initialTemplate: nextTemplate,
        smsSentAt: new Date(),
        smsConfirmedAt: null,
      },
      include: { selectedProvider: true },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId: null,
      eventType: "TASK_REASSIGNED",
      summary: `${
        task.selectedProvider?.name ?? "Provider"
      } declined (${reason ?? "unavailable"}). Auto-dispatched to next closest match: ${nextProvider.name}.`,
      metadata: {
        taskId: task.id,
        previousProviderId: providerId,
        nextProviderId: nextProvider.id,
      },
    });

    return { task: updated, reassignedProvider: sanitizeProvider(nextProvider) };
  }

  app.post("/api/provider-portal/tasks/:taskId/respond", async (req) => {
    const providerId = await resolveActorProviderId(req);
    const { taskId } = ProviderTaskParamsSchema.parse(req.params);
    const body = ProviderRespondInputSchema.parse(req.body);
    return processProviderTaskResponse({
      taskId,
      providerId,
      decision: body.decision,
      reason: body.reason,
      apiBaseUrl: resolveRequestOrigin(req),
    });
  });

  app.get("/api/provider-portal/tasks/:taskId/quick-respond", async (req, reply) => {
    const { taskId } = ProviderTaskParamsSchema.parse(req.params);
    const q = z
      .object({
        decision: z.enum(["ACCEPTED", "DECLINED"]),
        sig: z.string().min(1),
      })
      .parse(req.query);

    if (!verifyActionLink(taskId, q.decision, q.sig)) {
      return reply
        .status(403)
        .type("text/html")
        .send(
          `<!doctype html><html><body style="font-family:system-ui;padding:32px;background:#FAFAF8;color:#1A1917"><h2>Invalid or expired link</h2><p>Please respond from your DailyHelpz Provider Portal.</p></body></html>`
        );
    }

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      select: { selectedProviderId: true, providerStatus: true },
    });

    if (!task?.selectedProviderId) {
      return reply
        .status(404)
        .type("text/html")
        .send(
          `<!doctype html><html><body style="font-family:system-ui;padding:32px;background:#FAFAF8;color:#1A1917"><h2>Request no longer active</h2><p>This assignment has already been reassigned or closed.</p></body></html>`
        );
    }

    if (task.providerStatus === "ACCEPTED" && q.decision === "ACCEPTED") {
      return reply
        .type("text/html")
        .send(
          `<!doctype html><html><body style="font-family:system-ui;padding:32px;background:#FAFAF8;color:#1A1917"><div style="max-width:460px;margin:auto;background:#fff;border:1px solid #E9E8E4;border-radius:16px;padding:24px"><h2 style="color:#26523D">✓ Already Accepted & Connected</h2><p>The family has been notified. You may close this window.</p></div></body></html>`
        );
    }

    const result = await processProviderTaskResponse({
      taskId,
      providerId: task.selectedProviderId,
      decision: q.decision,
      reason: "1-tap link response",
      apiBaseUrl: resolveRequestOrigin(req),
    });

    const title =
      q.decision === "ACCEPTED"
        ? "✓ Request Accepted & Connected"
        : "Request Declined";
    const bodyText =
      q.decision === "ACCEPTED"
        ? "Thank you! The family app has been updated with a green confirmation tick so they can coordinate directly with you."
        : result.reassignedProvider
        ? `We have automatically re-routed this request to the next closest provider (${result.reassignedProvider.name}).`
        : "We have notified the family coordinator to review alternative options.";

    return reply
      .type("text/html")
      .send(
        `<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;padding:24px;background:#FAFAF8;color:#1A1917"><div style="max-width:460px;margin:24px auto;background:#fff;border:1px solid #E9E8E4;border-radius:20px;padding:24px"><h2 style="margin-top:0;color:${
          q.decision === "ACCEPTED" ? "#26523D" : "#7F303D"
        }">${title}</h2><p style="color:#57554F;line-height:1.5">${bodyText}</p></div></body></html>`
      );
  });

  app.post("/api/provider-portal/tasks/:taskId/confirm", async (req) => {
    const providerId = await resolveActorProviderId(req);
    const { taskId } = ProviderTaskParamsSchema.parse(req.params);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true, selectedProvider: true },
    });
    if (!task || task.selectedProviderId !== providerId) {
      throw new AppError(404, "TASK_NOT_FOUND", "Task not found for this provider.");
    }

    const updated = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
        providerStatus: "ACCEPTED",
        providerRespondedAt: new Date(),
        smsSentAt: task.smsSentAt ?? new Date(),
        smsConfirmedAt: new Date(),
        status: task.status === "PENDING" ? "IN_PROGRESS" : task.status,
      },
    });

    await recordActivity({
      familyId: task.request.familyId,
      requestId: task.requestId,
      actorUserId: null,
      eventType: "NOTIFICATION_SENT",
      summary: `${
        task.selectedProvider?.name ?? "Service provider"
      } accepted the request and connected with the family.`,
      metadata: {
        channel: "provider-portal-accept",
        providerId,
        taskId: task.id,
      },
    });

    return { task: updated };
  });
}

