import type { FastifyRequest } from "fastify";
import { AppError, DEMO_USERS } from "@dailyhelpz/shared";
import { prisma } from "../../lib/prisma.js";

export async function resolveActorUserId(req: FastifyRequest): Promise<string> {
  const headerVal = req.headers["x-demo-user-id"];
  const userId =
    typeof headerVal === "string" && headerVal.trim().length > 0
      ? headerVal.trim()
      : DEMO_USERS.AARAV;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(401, "INVALID_ACTOR", `Unknown demo actor: ${userId}`);
  }
  return user.id;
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

