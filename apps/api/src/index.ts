import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { ZodError } from "zod";
import { loadApiEnv } from "@dailyhelpz/config";
import { AppError } from "@dailyhelpz/shared";
import { prisma } from "./lib/prisma.js";
import { registerAuthRoutes } from "./modules/identity/auth.routes.js";
import { registerFamilyRoutes } from "./modules/families/families.routes.js";
import { registerConsentRoutes } from "./modules/consent/consent.routes.js";
import { registerRequestRoutes } from "./modules/requests/requests.routes.js";
import { registerCoordinationRoutes } from "./modules/coordination/coordination.routes.js";
import {
  createAiPlanAdapter,
  probeBedrockHealth,
} from "./modules/orchestration/ai-adapter.js";

const env = loadApiEnv(process.env);

const app = Fastify({
  logger: {
    level: env.NODE_ENV === "production" ? "info" : "debug",
  },
});

await app.register(cors, {
  origin: [
    ...env.APP_BASE_URL.split(",").map((s) => s.trim()).filter(Boolean),
    /\.vercel\.app$/,
    "http://localhost:3000",
    "http://localhost:8081",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:8081",
  ],
  credentials: true,
});

app.setErrorHandler((error, _req, reply) => {
  const errObj = error as {
    name?: string;
    code?: string;
    statusCode?: number;
    message?: string;
    details?: unknown;
    issues?: Array<{ path?: Array<string | number>; message?: string }>;
    flatten?: () => unknown;
  };

  if (error instanceof AppError || errObj?.name === "AppError") {
    return reply.status(errObj.statusCode ?? 400).send({
      error: {
        code: errObj.code ?? "APP_ERROR",
        message: errObj.message ?? "Request failed.",
        details: errObj.details,
      },
    });
  }

  if (error instanceof ZodError || errObj?.name === "ZodError") {
    const firstIssue = errObj.issues?.[0];
    const field = firstIssue?.path?.join(".") || "input";
    const detail = firstIssue?.message ?? "Request validation failed.";
    return reply.status(400).send({
      error: {
        code: "VALIDATION_ERROR",
        message: `${field}: ${detail}`,
        details: errObj.flatten?.(),
      },
    });
  }

  if (errObj?.code === "P2002") {
    return reply.status(409).send({
      error: {
        code: "CONFLICT",
        message: "A record with this value already exists.",
      },
    });
  }

  if (errObj?.code === "P2021" || errObj?.code === "P2022") {
    app.log.error(error, "Database schema is out of sync with Prisma schema");
    return reply.status(503).send({
      error: {
        code: "DATABASE_SCHEMA_ERROR",
        message: "Database schema is not initialized. Run prisma db push.",
      },
    });
  }

  app.log.error(error);
  return reply.status(500).send({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
  });
});

app.get("/", async () => ({
  status: "ok",
  service: "dailyhelpz-api",
  health: "/health",
}));

app.get("/health", async () => {
  await prisma.$queryRaw`SELECT 1`;
  return {
    status: "ok",
    service: "dailyhelpz-api",
    aiAdapter: createAiPlanAdapter().name,
    timestamp: new Date().toISOString(),
  };
});

app.get("/api/ai/health", async (req) => {
  const query = req.query as { live?: string };
  const adapter = createAiPlanAdapter();
  const live = query?.live === "true" || query?.live === "1";

  return {
    configuredProvider: env.AI_PROVIDER,
    configuredModel: env.AI_MODEL || null,
    awsRegion: env.AWS_REGION,
    activeAdapter: adapter.name,
    ...(live ? { bedrockProbe: await probeBedrockHealth(env.AI_MODEL) } : {}),
  };
});

await registerAuthRoutes(app);
await registerFamilyRoutes(app);
await registerConsentRoutes(app);
await registerRequestRoutes(app);
await registerCoordinationRoutes(app);

const start = async () => {
  try {
    await app.listen({ port: env.PORT, host: "0.0.0.0" });
    app.log.info(`DailyHelpz API listening on port ${env.PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
