import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  CreateRoutineCheckInInputSchema,
  GrantConsentInputSchema,
  UpdateMemberProfileInputSchema,
} from "@dailyhelpz/contracts";
import { prisma } from "../../lib/prisma.js";
import {
  assertFamilyMember,
  resolveActorUserId,
} from "../identity/identity.js";
import {
  grantConsent,
  hasActiveNotesConsent,
  listProfileConsents,
  revokeConsent,
  sanitizeCareContext,
} from "./consent.service.js";
import { AppError } from "@dailyhelpz/shared";
import { decryptField, encryptField } from "../../lib/crypto.js";

const ProfileParamsSchema = z.object({ profileId: z.string().min(1) });
const ConsentParamsSchema = z.object({ consentId: z.string().min(1) });

export async function registerConsentRoutes(app: FastifyInstance) {
  app.get("/api/profiles/:profileId/consents", async (req) => {
    const { profileId } = ProfileParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const data = await listProfileConsents(profileId);
    await assertFamilyMember(data.profile.familyId, actorUserId);

    const hasNotesConsent = hasActiveNotesConsent(data.consents);

    return {
      profile: sanitizeCareContext(data.profile, hasNotesConsent),
      consents: data.consents,
    };
  });

  app.post("/api/profiles/:profileId/consents", async (req, reply) => {
    const { profileId } = ProfileParamsSchema.parse(req.params);
    const body = GrantConsentInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const profile = await prisma.memberProfile.findUnique({
      where: { id: profileId },
    });
    if (!profile) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "Member profile not found.");
    }
    await assertFamilyMember(profile.familyId, actorUserId);

    const grant = await grantConsent({
      profileId,
      actorUserId,
      granteeUserId: body.granteeUserId,
      scope: body.scope,
      purpose: body.purpose,
      expiresAt: body.expiresAt,
    });

    return reply.status(201).send({ consent: grant });
  });

  app.post("/api/consents/:consentId/revoke", async (req) => {
    const { consentId } = ConsentParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const existing = await prisma.consentGrant.findUnique({
      where: { id: consentId },
    });
    if (!existing) {
      throw new AppError(404, "CONSENT_NOT_FOUND", "Consent grant not found.");
    }
    await assertFamilyMember(existing.familyId, actorUserId);

    const updated = await revokeConsent(consentId, actorUserId);
    return { consent: updated };
  });

  app.patch("/api/profiles/:profileId", async (req) => {
    const { profileId } = ProfileParamsSchema.parse(req.params);
    const body = UpdateMemberProfileInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const profile = await prisma.memberProfile.findUnique({
      where: { id: profileId },
      include: {
        consents: {
          where: { scope: "ASSISTANCE_NOTES", status: "GRANTED" },
        },
      },
    });
    if (!profile) {
      throw new AppError(404, "PROFILE_NOT_FOUND", "Member profile not found.");
    }
    await assertFamilyMember(profile.familyId, actorUserId);

    const isSelf = profile.userId === actorUserId;
    const hasNotesConsent = profile.consents.some(
      (c) => !c.expiresAt || c.expiresAt > new Date()
    );
    const updatingCareFields =
      body.preferredClinicLabel !== undefined ||
      body.accessibilityNeeds !== undefined ||
      body.preferredTimeWindow !== undefined ||
      body.assistanceNotes !== undefined;

    if (updatingCareFields && !isSelf && !hasNotesConsent) {
      throw new AppError(
        403,
        "CONSENT_REQUIRED",
        "ASSISTANCE_NOTES consent is required to edit care preferences for another member."
      );
    }

    const updated = await prisma.memberProfile.update({
      where: { id: profileId },
      data: {
        ...(body.preferredContactMethod !== undefined
          ? { preferredContactMethod: body.preferredContactMethod }
          : {}),
        ...(body.preferredClinicLabel !== undefined
          ? { preferredClinicLabel: body.preferredClinicLabel }
          : {}),
        ...(body.accessibilityNeeds !== undefined
          ? { accessibilityNeeds: encryptField(body.accessibilityNeeds) }
          : {}),
        ...(body.preferredTimeWindow !== undefined
          ? { preferredTimeWindow: body.preferredTimeWindow }
          : {}),
        ...(body.assistanceNotes !== undefined
          ? { assistanceNotes: encryptField(body.assistanceNotes) }
          : {}),
      },
    });

    return {
      profile: sanitizeCareContext(updated, isSelf || hasNotesConsent),
    };
  });

  app.get("/api/profiles/:profileId/check-ins", async (req) => {
    const { profileId } = ProfileParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const data = await listProfileConsents(profileId);
    await assertFamilyMember(data.profile.familyId, actorUserId);

    const isSelf = data.profile.userId === actorUserId;
    const hasNotesConsent = hasActiveNotesConsent(data.consents);

    if (!isSelf && !hasNotesConsent) {
      return { checkIns: [], consentHidden: true };
    }

    const checkIns = await prisma.routineCheckIn.findMany({
      where: { subjectProfileId: profileId },
      include: {
        recordedByUser: { select: { id: true, displayName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
    });

    return {
      checkIns: checkIns.map((ci) => ({
        ...ci,
        note: decryptField(ci.note) ?? null,
      })),
      consentHidden: false,
    };
  });

  app.post("/api/profiles/:profileId/check-ins", async (req, reply) => {
    const { profileId } = ProfileParamsSchema.parse(req.params);
    const body = CreateRoutineCheckInInputSchema.parse(req.body);
    const actorUserId = await resolveActorUserId(req);

    const data = await listProfileConsents(profileId);
    await assertFamilyMember(data.profile.familyId, actorUserId);

    const isSelf = data.profile.userId === actorUserId;
    const hasNotesConsent = hasActiveNotesConsent(data.consents);

    if (!isSelf && !hasNotesConsent) {
      throw new AppError(
        403,
        "CONSENT_REQUIRED",
        "ASSISTANCE_NOTES consent is required to log routine check-ins for another member."
      );
    }

    const checkIn = await prisma.routineCheckIn.create({
      data: {
        familyId: data.profile.familyId,
        subjectProfileId: profileId,
        recordedByUserId: actorUserId,
        label: body.label,
        status: body.status,
        note: encryptField(body.note),
      },
      include: {
        recordedByUser: { select: { id: true, displayName: true } },
      },
    });

    return reply.status(201).send({ checkIn });
  });
}

