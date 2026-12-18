import type { EventType } from "@dailyhelpz/contracts";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma.js";

export interface RecordActivityParams {
  familyId: string;
  requestId?: string | null;
  actorUserId?: string | null;
  eventType: EventType;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function recordActivity(params: RecordActivityParams) {
  return prisma.activityEvent.create({
    data: {
      familyId: params.familyId,
      requestId: params.requestId ?? null,
      actorUserId: params.actorUserId ?? null,
      eventType: params.eventType,
      summary: params.summary,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

export async function listFamilyActivity(
  familyId: string,
  filters?: { requestId?: string; memberUserId?: string }
) {
  return prisma.activityEvent.findMany({
    where: {
      familyId,
      ...(filters?.requestId ? { requestId: filters.requestId } : {}),
      ...(filters?.memberUserId ? { actorUserId: filters.memberUserId } : {}),
    },
    include: {
      actor: { select: { id: true, displayName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

