import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import {
  assertFamilyMember,
  resolveActorUserId,
} from "../identity/identity.js";
import { listFamilyActivity } from "../activity/activity.service.js";
import {
  hasActiveNotesConsent,
  sanitizeCareContext,
} from "../consent/consent.service.js";
import { AppError } from "@dailyhelpz/shared";

const FamilyParamsSchema = z.object({
  familyId: z.string().min(1),
});

const ActivityQuerySchema = z.object({
  requestId: z.string().optional(),
  memberUserId: z.string().optional(),
});

const ProviderQuerySchema = z.object({
  category: z.string().optional(),
  q: z.string().optional(),
});

export async function registerFamilyRoutes(app: FastifyInstance) {
  app.get("/api/families/:familyId", async (req) => {
    const { familyId } = FamilyParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(familyId, actorUserId);

    const family = await prisma.family.findUnique({
      where: { id: familyId },
      include: {
        memberships: {
          include: {
            user: { select: { id: true, displayName: true, email: true } },
          },
        },
        profiles: {
          include: {
            consents: {
              where: { status: "GRANTED" },
              select: {
                id: true,
                scope: true,
                status: true,
                granteeUserId: true,
                expiresAt: true,
              },
            },
          },
        },
        requests: {
          include: {
            requesterProfile: {
              select: { id: true, displayName: true, relationshipLabel: true },
            },
            plans: {
              orderBy: { version: "desc" },
              take: 1,
              include: { approval: true },
            },
            tasks: {
              include: {
                assignedToUser: { select: { id: true, displayName: true } },
                selectedProvider: {
                  select: { id: true, name: true, isDemoData: true },
                },
              },
            },
          },
          orderBy: { createdAt: "desc" },
          take: 20,
        },
        activityEvents: {
          include: {
            actor: { select: { id: true, displayName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    if (!family) {
      throw new AppError(404, "FAMILY_NOT_FOUND", "Family not found.");
    }

    // Never expose raw assistanceNotes or structured care preferences unless ASSISTANCE_NOTES consent is granted
    const sanitizedProfiles = family.profiles.map((p) =>
      sanitizeCareContext(p, hasActiveNotesConsent(p.consents))
    );

    return {
      ...family,
      profiles: sanitizedProfiles,
    };
  });

  app.get("/api/families/:familyId/members", async (req) => {
    const { familyId } = FamilyParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(familyId, actorUserId);

    const profiles = await prisma.memberProfile.findMany({
      where: { familyId },
      include: {
        user: { select: { id: true, displayName: true, email: true } },
        consents: {
          orderBy: { grantedAt: "desc" },
          include: {
            granteeUser: { select: { id: true, displayName: true } },
          },
        },
      },
    });

    const sanitizedMembers = profiles.map((p) =>
      sanitizeCareContext(p, hasActiveNotesConsent(p.consents))
    );

    return { members: sanitizedMembers };
  });

  app.get("/api/families/:familyId/activity", async (req) => {
    const { familyId } = FamilyParamsSchema.parse(req.params);
    const query = ActivityQuerySchema.parse(req.query);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(familyId, actorUserId);

    const events = await listFamilyActivity(familyId, query);
    return { events };
  });

  app.get("/api/families/:familyId/providers", async (req) => {
    const { familyId } = FamilyParamsSchema.parse(req.params);
    const query = ProviderQuerySchema.parse(req.query);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(familyId, actorUserId);

    const providers = await prisma.provider.findMany({
      where: {
        ...(query.category ? { category: query.category } : {}),
        ...(query.q
          ? {
              OR: [
                { name: { contains: query.q, mode: "insensitive" } },
                { addressLabel: { contains: query.q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
    });
    return { providers };
  });
}

