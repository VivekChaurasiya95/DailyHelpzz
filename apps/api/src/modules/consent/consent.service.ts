import type { ConsentScope } from "@dailyhelpz/contracts";
import { AppError } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import { decryptField } from "../../lib/crypto.js";
import { recordActivity } from "../activity/activity.service.js";

export async function getActiveConsentGrants(
  familyId: string,
  subjectProfileId: string
) {
  const now = new Date();
  const grants = await prisma.consentGrant.findMany({
    where: {
      familyId,
      subjectProfileId,
      status: "GRANTED",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: {
      granteeUser: { select: { id: true, displayName: true } },
    },
  });
  return grants;
}

export function hasActiveScope(
  grants: Array<{ scope: string }>,
  scope: ConsentScope
): boolean {
  return grants.some((g) => g.scope === scope);
}

export function hasActiveNotesConsent(
  consents: Array<{
    scope: string;
    status: string;
    expiresAt?: Date | null;
  }>
): boolean {
  const now = new Date();
  return consents.some(
    (c) =>
      c.scope === "ASSISTANCE_NOTES" &&
      c.status === "GRANTED" &&
      (!c.expiresAt || c.expiresAt > now)
  );
}

export function sanitizeCareContext<
  T extends {
    assistanceNotes?: string | null;
    preferredClinicLabel?: string | null;
    accessibilityNeeds?: string | null;
    preferredTimeWindow?: string | null;
  },
>(profile: T, hasNotesConsent: boolean): T {
  if (hasNotesConsent) {
    return {
      ...profile,
      assistanceNotes: decryptField(profile.assistanceNotes) ?? null,
      accessibilityNeeds: decryptField(profile.accessibilityNeeds) ?? null,
    };
  }
  return {
    ...profile,
    assistanceNotes: null,
    preferredClinicLabel: null,
    accessibilityNeeds: null,
    preferredTimeWindow: null,
  };
}

export async function listProfileConsents(profileId: string) {
  const profile = await prisma.memberProfile.findUnique({
    where: { id: profileId },
  });
  if (!profile) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "Member profile not found.");
  }

  const consents = await prisma.consentGrant.findMany({
    where: { subjectProfileId: profileId },
    include: {
      granteeUser: { select: { id: true, displayName: true } },
    },
    orderBy: { grantedAt: "desc" },
  });

  return { profile, consents };
}

export async function grantConsent(params: {
  profileId: string;
  actorUserId: string;
  granteeUserId: string;
  scope: ConsentScope;
  purpose: string;
  expiresAt?: string;
}) {
  const profile = await prisma.memberProfile.findUnique({
    where: { id: params.profileId },
  });
  if (!profile) {
    throw new AppError(404, "PROFILE_NOT_FOUND", "Member profile not found.");
  }

  // Revoke any prior GRANTED record for the same (subject, grantee, scope) to keep one active grant per scope
  await prisma.consentGrant.updateMany({
    where: {
      familyId: profile.familyId,
      subjectProfileId: profile.id,
      granteeUserId: params.granteeUserId,
      scope: params.scope,
      status: "GRANTED",
    },
    data: {
      status: "REVOKED",
      revokedAt: new Date(),
    },
  });

  const grant = await prisma.consentGrant.create({
    data: {
      familyId: profile.familyId,
      subjectProfileId: profile.id,
      granteeUserId: params.granteeUserId,
      scope: params.scope,
      purpose: params.purpose,
      status: "GRANTED",
      expiresAt: params.expiresAt ? new Date(params.expiresAt) : null,
    },
    include: {
      granteeUser: { select: { id: true, displayName: true } },
    },
  });

  await recordActivity({
    familyId: profile.familyId,
    actorUserId: params.actorUserId,
    eventType: "CONSENT_GRANTED",
    summary: `Granted ${params.scope} consent for ${profile.displayName}.`,
    metadata: { consentId: grant.id, scope: params.scope },
  });

  return grant;
}

export async function revokeConsent(consentId: string, actorUserId: string) {
  const existing = await prisma.consentGrant.findUnique({
    where: { id: consentId },
    include: { subjectProfile: true },
  });
  if (!existing) {
    throw new AppError(404, "CONSENT_NOT_FOUND", "Consent grant not found.");
  }

  const updated = await prisma.consentGrant.update({
    where: { id: consentId },
    data: {
      status: "REVOKED",
      revokedAt: new Date(),
    },
    include: {
      granteeUser: { select: { id: true, displayName: true } },
    },
  });

  await recordActivity({
    familyId: existing.familyId,
    actorUserId,
    eventType: "CONSENT_REVOKED",
    summary: `Revoked ${existing.scope} consent for ${existing.subjectProfile.displayName}.`,
    metadata: { consentId: existing.id, scope: existing.scope },
  });

  return updated;
}

