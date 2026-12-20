import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { UpdateProviderContactSchema } from "@dailyhelpz/contracts";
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
import { AppError, geocodeLocationText, isLegacyDelhiFallback } from "@dailyhelpz/shared";
import { decryptField } from "../../lib/crypto.js";

const FamilyParamsSchema = z.object({
  familyId: z.string().min(1),
});

const ActivityQuerySchema = z.object({
  requestId: z.string().optional(),
  memberUserId: z.string().optional(),
});

const NearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const ProviderParamsSchema = z.object({
  familyId: z.string().min(1),
  providerId: z.string().min(1),
});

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
      requests: family.requests.map((r) => ({
        ...r,
        originalMessage: decryptField(r.originalMessage) ?? r.originalMessage,
      })),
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
    return { providers: providers.map((p) => isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel) ? { ...p, latitude: null, longitude: null } : p) };
  });

  app.get("/api/providers/nearby", async (req) => {
    const { lat, lng } = NearbyQuerySchema.parse(req.query);
    const providers = await prisma.provider.findMany();
    const withDistance = providers
      .map((p) => {
        const invalid = isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel);
        return {
          ...p,
          latitude: invalid ? null : p.latitude,
          longitude: invalid ? null : p.longitude,
          distanceKm:
            !invalid && p.latitude != null && p.longitude != null
              ? haversineKm(lat, lng, p.latitude, p.longitude)
              : null,
        };
      })
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    return { origin: { lat, lng }, providers: withDistance };
  });

  app.get("/api/families/:familyId/providers/nearby", async (req) => {
    const { familyId } = FamilyParamsSchema.parse(req.params);
    const { lat, lng } = NearbyQuerySchema.parse(req.query);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(familyId, actorUserId);

    const providers = await prisma.provider.findMany();
    const withDistance = providers
      .map((p) => {
        const invalid = isLegacyDelhiFallback(p.latitude, p.longitude, p.addressLabel);
        return {
          ...p,
          latitude: invalid ? null : p.latitude,
          longitude: invalid ? null : p.longitude,
          distanceKm:
            !invalid && p.latitude != null && p.longitude != null
              ? haversineKm(lat, lng, p.latitude, p.longitude)
              : null,
        };
      })
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    return { origin: { lat, lng }, providers: withDistance };
  });

  app.patch("/api/families/:familyId/providers/:providerId", async (req) => {
    const { familyId, providerId } = ProviderParamsSchema.parse(req.params);
    const body = UpdateProviderContactSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);
    await assertFamilyMember(familyId, actorUserId);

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

    const provider = await prisma.provider.update({
      where: { id: providerId },
      data: {
        phoneLabel: body.phoneLabel,
        ...(body.addressLabel ? { addressLabel: body.addressLabel } : {}),
        ...(geocoded
          ? { latitude: geocoded.lat, longitude: geocoded.lng }
          : {}),
      },
    });
    return { provider };
  });
}

