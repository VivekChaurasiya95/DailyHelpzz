import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { GrantConsentInputSchema } from "@dailyhelpz/contracts";
import { prisma } from "../../lib/prisma.js";
import {
  assertFamilyMember,
  resolveActorUserId,
} from "../identity/identity.js";
import {
  grantConsent,
  listProfileConsents,
  revokeConsent,
} from "./consent.service.js";
import { AppError } from "@dailyhelpz/shared";

const ProfileParamsSchema = z.object({ profileId: z.string().min(1) });
const ConsentParamsSchema = z.object({ consentId: z.string().min(1) });

export async function registerConsentRoutes(app: FastifyInstance) {
  app.get("/api/profiles/:profileId/consents", async (req) => {
    const { profileId } = ProfileParamsSchema.parse(req.params);
    const actorUserId = await resolveActorUserId(req);

    const data = await listProfileConsents(profileId);
    await assertFamilyMember(data.profile.familyId, actorUserId);

    const hasNotesConsent = data.consents.some(
      (c) => c.scope === "ASSISTANCE_NOTES" && c.status === "GRANTED"
    );

    return {
      profile: {
        ...data.profile,
        assistanceNotes: hasNotesConsent ? data.profile.assistanceNotes : null,
        preferredClinicLabel: hasNotesConsent
          ? data.profile.preferredClinicLabel
          : null,
        accessibilityNeeds: hasNotesConsent
          ? data.profile.accessibilityNeeds
          : null,
        preferredTimeWindow: hasNotesConsent
          ? data.profile.preferredTimeWindow
          : null,
      },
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
}

