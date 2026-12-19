import crypto from "node:crypto";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateFamilyInputSchema,
  LoginInputSchema,
  ProviderSignupInputSchema,
  UpdateProviderContactSchema,
  UserSignupInputSchema,
} from "@dailyhelpz/contracts";
import { AppError } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import { resolveActorUserId } from "./identity.js";
import { recordActivity } from "../activity/activity.service.js";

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

function sanitizeProvider<T extends { passwordHash?: string | null }>(p: T) {
  const { passwordHash: _ph, ...rest } = p;
  return rest;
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

    let createdFamily: { id: string; name: string } | null = null;
    let createdProfileId: string | null = null;

    if (body.familyName) {
      const family = await prisma.family.create({
        data: { name: body.familyName },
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
          displayName: body.displayName,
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
      createdFamily = { id: family.id, name: family.name };
      createdProfileId = profile.id;
    }

    return reply.status(201).send({
      role: "FAMILY_USER",
      user,
      family: createdFamily,
      profileId: createdProfileId,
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
      user: { id: user.id, displayName: user.displayName, email: user.email },
      family: primaryFamily,
      families: user.memberships.map((m) => ({
        id: m.family.id,
        name: m.family.name,
        role: m.role,
      })),
      profileId: primaryProfile?.id ?? null,
    };
  });

  app.post("/api/families", async (req, reply) => {
    const body = CreateFamilyInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const user = await prisma.user.findUnique({ where: { id: actorUserId } });
    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found.");
    }

    const family = await prisma.family.create({
      data: { name: body.name },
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
    const existing = await prisma.provider.findUnique({
      where: { email: body.email.toLowerCase() },
    });
    if (existing) {
      throw new AppError(
        409,
        "EMAIL_TAKEN",
        "A service provider with this email already exists."
      );
    }

    const provider = await prisma.provider.create({
      data: {
        name: body.name,
        email: body.email.toLowerCase(),
        passwordHash: hashPassword(body.password),
        phoneLabel: body.phoneLabel,
        category: body.category,
        serviceTag: body.serviceTag,
        addressLabel: body.addressLabel,
        serviceArea: body.serviceArea ?? "Local neighborhood (5 km radius)",
        operatingHours: body.operatingHours ?? "8:00 AM - 8:00 PM",
        hourlyRateLabel: body.hourlyRateLabel ?? "Standard visit fee (confirm via SMS)",
        bio: body.bio ?? "Verified family care service provider.",
        latitude: 28.6145,
        longitude: 77.21,
        isDemoData: false,
        availabilityLabel: `${body.operatingHours ?? "8:00 AM - 8:00 PM"} · SMS + Call`,
      },
    });

    return reply.status(201).send({
      role: "SERVICE_PROVIDER",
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
      provider: sanitizeProvider(provider),
    };
  });

  app.get("/api/provider-portal/me", async (req) => {
    const providerId = req.headers["x-provider-id"];
    if (typeof providerId !== "string" || !providerId.trim()) {
      throw new AppError(401, "PROVIDER_AUTH_REQUIRED", "Provider ID header is required.");
    }

    const provider = await prisma.provider.findUnique({
      where: { id: providerId.trim() },
      include: {
        tasks: {
          include: {
            request: {
              include: {
                requesterProfile: {
                  select: { displayName: true, relationshipLabel: true },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!provider) {
      throw new AppError(404, "PROVIDER_NOT_FOUND", "Service provider not found.");
    }

    return { provider: sanitizeProvider(provider) };
  });

  app.patch("/api/provider-portal/me", async (req) => {
    const providerId = req.headers["x-provider-id"];
    if (typeof providerId !== "string" || !providerId.trim()) {
      throw new AppError(401, "PROVIDER_AUTH_REQUIRED", "Provider ID header is required.");
    }
    const body = UpdateProviderContactSchema.parse(req.body);

    const updated = await prisma.provider.update({
      where: { id: providerId.trim() },
      data: {
        phoneLabel: body.phoneLabel,
        ...(body.addressLabel ? { addressLabel: body.addressLabel } : {}),
        ...(body.serviceArea !== undefined ? { serviceArea: body.serviceArea } : {}),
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
      },
    });

    return { provider: sanitizeProvider(updated) };
  });

  app.post("/api/provider-portal/tasks/:taskId/confirm", async (req) => {
    const providerId = req.headers["x-provider-id"];
    if (typeof providerId !== "string" || !providerId.trim()) {
      throw new AppError(401, "PROVIDER_AUTH_REQUIRED", "Provider ID header is required.");
    }
    const { taskId } = ProviderTaskParamsSchema.parse(req.params);

    const task = await prisma.coordinationTask.findUnique({
      where: { id: taskId },
      include: { request: true, selectedProvider: true },
    });
    if (!task || task.selectedProviderId !== providerId.trim()) {
      throw new AppError(404, "TASK_NOT_FOUND", "Task not found for this provider.");
    }

    const updated = await prisma.coordinationTask.update({
      where: { id: task.id },
      data: {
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
        providerId: providerId.trim(),
        taskId: task.id,
      },
    });

    return { task: updated };
  });
}

