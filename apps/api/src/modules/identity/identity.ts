import type { FastifyRequest } from "fastify";
import { AppError } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";
import { verifySessionToken } from "../../lib/crypto.js";

export async function resolveActorUserId(req: FastifyRequest): Promise<string> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (!payload || payload.role !== "FAMILY_USER") {
      throw new AppError(
        401,
        "INVALID_TOKEN",
        "Invalid or expired session token."
      );
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) {
      throw new AppError(401, "INVALID_ACTOR", "Authenticated user not found.");
    }
    return user.id;
  }

  const headerVal =
    req.headers["x-user-id"] ?? req.headers["x-demo-user-id"];
  const userId =
    typeof headerVal === "string" && headerVal.trim().length > 0
      ? headerVal.trim()
      : null;

  if (!userId) {
    throw new AppError(
      401,
      "AUTH_REQUIRED",
      "Please sign in as a family member to continue."
    );
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(401, "INVALID_ACTOR", `Unknown user account: ${userId}`);
  }
  return user.id;
}

export async function resolveActorProviderId(
  req: FastifyRequest
): Promise<string> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    const payload = verifySessionToken(token);
    if (!payload || payload.role !== "SERVICE_PROVIDER") {
      throw new AppError(
        401,
        "INVALID_TOKEN",
        "Invalid or expired provider token."
      );
    }
    return payload.sub;
  }

  const providerId = req.headers["x-provider-id"];
  if (typeof providerId === "string" && providerId.trim().length > 0) {
    return providerId.trim();
  }
  throw new AppError(
    401,
    "PROVIDER_AUTH_REQUIRED",
    "Provider authentication is required."
  );
}

export async function assertFamilyMember(
  familyId: string,
  userId: string
): Promise<{ role: string }> {
  const membership = await prisma.familyMembership.findUnique({
    where: { familyId_userId: { familyId, userId } },
  });
  if (!membership || membership.status !== "ACTIVE") {
    throw new AppError(
      403,
      "FORBIDDEN_FAMILY_ACCESS",
      "Actor is not an active member of this family."
    );
  }
  return { role: membership.role };
}
