import Fastify from "fastify";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
import { AppError } from "@dailyhelpz/shared";

const mockPrisma = {
  user: {
    findUnique: vi.fn(),
  },
  familyMembership: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
  memberProfile: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  consentGrant: {
    findMany: vi.fn(),
  },
  assistancePlan: {
    findUnique: vi.fn(),
  },
  assistanceRequest: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  provider: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  coordinationTask: {
    updateMany: vi.fn(),
  },
  requestComment: {
    create: vi.fn(),
  },
  routineCheckIn: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  activityEvent: {
    create: vi.fn(),
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
};

vi.mock("../../lib/prisma.js", () => ({
  prisma: mockPrisma,
}));

const { registerFamilyRoutes } = await import("../families/families.routes.js");
const { registerAuthRoutes } = await import("../identity/auth.routes.js");
const { registerConsentRoutes } = await import("../consent/consent.routes.js");
const { registerRequestRoutes } = await import("../requests/requests.routes.js");
const { registerCoordinationRoutes } = await import("./coordination.routes.js");

async function buildTestApp() {
  const app = Fastify();
  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: { code: "VALIDATION_ERROR", message: "Validation failed." },
      });
    }
    return reply.status(500).send({ error: { code: "INTERNAL_ERROR" } });
  });

  await registerFamilyRoutes(app);
  await registerAuthRoutes(app);
  await registerConsentRoutes(app);
  await registerRequestRoutes(app);
  await registerCoordinationRoutes(app);
  return app;
}

describe("API Route Integration (Fastify inject)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue({
      id: "user_aarav",
      displayName: "Aarav Sharma",
    });
    mockPrisma.familyMembership.findUnique.mockResolvedValue({
      id: "mem_1",
      familyId: "fam_sharma",
      userId: "user_aarav",
      role: "COORDINATOR",
      status: "ACTIVE",
    });
  });

  it("strips care preferences on GET /api/families/:familyId/members when ASSISTANCE_NOTES is revoked", async () => {
    mockPrisma.memberProfile.findMany.mockResolvedValue([
      {
        id: "prof_meera",
        familyId: "fam_sharma",
        displayName: "Meera Sharma",
        relationshipLabel: "Parent",
        preferredContactMethod: "Phone",
        assistanceNotes: "Secret note",
        preferredClinicLabel: "Greenwood Clinic",
        accessibilityNeeds: "Step-free",
        preferredTimeWindow: "Morning",
        consents: [{ scope: "ASSISTANCE_NOTES", status: "REVOKED", expiresAt: null }],
      },
    ]);

    const app = await buildTestApp();
    const res = await app.inject({
      method: "GET",
      url: "/api/families/fam_sharma/members",
      headers: { "x-demo-user-id": "user_aarav" },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.members[0].assistanceNotes).toBeNull();
    expect(body.members[0].preferredClinicLabel).toBeNull();
    expect(body.members[0].accessibilityNeeds).toBeNull();
    expect(body.members[0].preferredTimeWindow).toBeNull();
  });

  it("uses the supplied Gwalior origin and hides legacy Delhi pins", async () => {
    mockPrisma.provider.findMany.mockResolvedValue([
      { id: "gwalior", name: "Phoolbagh", addressLabel: "Phoolbagh, Gwalior", latitude: 26.2186, longitude: 78.1726 },
      { id: "legacy", name: "Sewa Nagar", addressLabel: "Sewa Nagar, Gwalior", latitude: 28.6145, longitude: 77.21 },
    ]);
    mockPrisma.assistanceRequest.findUnique.mockResolvedValue({
      id: "req_map", familyId: "fam_sharma", requesterProfileId: "prof_meera",
      originalMessage: "Household help", requesterProfile: { displayName: "Meera", preferredTimeWindow: null },
      plans: [], tasks: [], activityEvents: [], comments: [],
    });
    mockPrisma.consentGrant.findMany.mockResolvedValue([]);
    const app = await buildTestApp();
    const headers = { "x-demo-user-id": "user_aarav" };
    const detail = await app.inject({ method: "GET", url: "/api/assistance-requests/req_map?lat=26.216&lng=78.174", headers });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().providers.find((p: { id: string }) => p.id === "gwalior").distanceKm).toBe(0.32);
    expect(detail.json().providers.find((p: { id: string }) => p.id === "legacy")).toMatchObject({ latitude: null, longitude: null, distanceKm: null });
    const nearby = await app.inject({ method: "GET", url: "/api/providers/nearby?lat=26.216&lng=78.174" });
    expect(nearby.statusCode).toBe(200);
    expect(nearby.json().providers.find((p: { id: string }) => p.id === "gwalior").distanceKm).toBe(0.32);
    expect(nearby.json().providers.find((p: { id: string }) => p.id === "legacy")).toMatchObject({ latitude: null, longitude: null, distanceKm: null });
    await app.close();
  });

  it("rejects an ambiguous provider address instead of storing Delhi coordinates", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ lat: "26.221191", lon: "78.186609", display_name: "Gwalior, Madhya Pradesh" }],
    }) as typeof fetch;
    mockPrisma.provider.findUnique.mockResolvedValue(null);
    const app = await buildTestApp();
    try {
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/provider/signup",
        payload: {
          name: "Sewa Nagar Helper", email: "sewa@example.com", password: "password123",
          phoneLabel: "+919876543210", category: "HOUSEHOLD_HELP", serviceTag: "Household & Repairs",
          addressLabel: "Sewa Nagar, Gwalior, Madhya Pradesh", serviceArea: "Gwalior",
        },
      });
      expect(response.statusCode).toBe(422);
      expect(response.json().error.code).toBe("ADDRESS_NOT_FOUND");
      expect(mockPrisma.provider.create).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
      await app.close();
    }
  });

  it("blocks provider summary share on approve when PROVIDER_SUMMARY_SHARE consent is missing", async () => {
    mockPrisma.assistancePlan.findUnique.mockResolvedValue({
      id: "plan_1",
      requestId: "req_1",
      summary: "Clinic visit",
      approval: null,
      tasks: [],
      request: {
        familyId: "fam_sharma",
        requesterProfileId: "prof_meera",
        requesterProfile: { userId: "user_meera" },
      },
    });
    mockPrisma.familyMembership.findFirst.mockResolvedValue({
      userId: "user_aarav",
      user: { displayName: "Aarav Sharma" },
    });
    mockPrisma.consentGrant.findMany.mockResolvedValue([
      { id: "g1", scope: "CONTACT_COORDINATION", status: "GRANTED", expiresAt: null },
    ]);

    const app = await buildTestApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/plans/plan_1/approve",
      headers: { "x-demo-user-id": "user_aarav" },
      payload: { shareSummaryWithProvider: true },
    });

    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe("CONSENT_REQUIRED");
  });

  it("rejects cancellation of an already COMPLETED request", async () => {
    mockPrisma.assistanceRequest.findUnique.mockResolvedValue({
      id: "req_done",
      familyId: "fam_sharma",
      status: "COMPLETED",
    });

    const app = await buildTestApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/assistance-requests/req_done/cancel",
      headers: { "x-demo-user-id": "user_aarav" },
      payload: { reason: "Test" },
    });

    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe("REQUEST_FINALIZED");
  });

  it("blocks editing another member's care preferences without ASSISTANCE_NOTES consent", async () => {
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: "prof_meera",
      familyId: "fam_sharma",
      userId: "user_meera",
      consents: [],
    });

    const app = await buildTestApp();
    const res = await app.inject({
      method: "PATCH",
      url: "/api/profiles/prof_meera",
      headers: { "x-demo-user-id": "user_aarav" },
      payload: { preferredClinicLabel: "New Clinic" },
    });

    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe("CONSENT_REQUIRED");
  });

  it("requires explicit confirmation on POST /api/emergency-simulation", async () => {
    const app = await buildTestApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/emergency-simulation",
      headers: { "x-demo-user-id": "user_aarav" },
      payload: {
        familyId: "fam_sharma",
        requesterProfileId: "prof_meera",
        situationSummary: "Meera reported feeling dizzy",
        confirmedContactShare: false,
        includeLocationIfConsented: false,
      },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("CONFIRMATION_REQUIRED");
  });

  it("posts a care-circle comment on POST /api/assistance-requests/:requestId/comments", async () => {
    mockPrisma.assistanceRequest.findUnique.mockResolvedValue({
      id: "req_1",
      familyId: "fam_sharma",
    });
    mockPrisma.requestComment.create.mockResolvedValue({
      id: "c_1",
      requestId: "req_1",
      authorUserId: "user_aarav",
      body: "On my way to pick up Mom.",
      createdAt: new Date().toISOString(),
      author: { id: "user_aarav", displayName: "Aarav Sharma" },
    });

    const app = await buildTestApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/assistance-requests/req_1/comments",
      headers: { "x-demo-user-id": "user_aarav" },
      payload: { body: "On my way to pick up Mom." },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().comment.body).toBe("On my way to pick up Mom.");
  });

  it("hides and blocks routine check-ins when ASSISTANCE_NOTES consent is missing", async () => {
    mockPrisma.memberProfile.findUnique.mockResolvedValue({
      id: "prof_meera",
      familyId: "fam_sharma",
      userId: "user_meera",
    });
    mockPrisma.consentGrant.findMany.mockResolvedValue([]);

    const app = await buildTestApp();
    const getRes = await app.inject({
      method: "GET",
      url: "/api/profiles/prof_meera/check-ins",
      headers: { "x-demo-user-id": "user_aarav" },
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json()).toEqual({ checkIns: [], consentHidden: true });

    const postRes = await app.inject({
      method: "POST",
      url: "/api/profiles/prof_meera/check-ins",
      headers: { "x-demo-user-id": "user_aarav" },
      payload: { label: "Morning routine completed", status: "COMPLETED" },
    });
    expect(postRes.statusCode).toBe(403);
    expect(postRes.json().error.code).toBe("CONSENT_REQUIRED");
  });
});

