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
  if (error instanceof AppError) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    const field = firstIssue?.path?.join(".") || "input";
    const detail = firstIssue?.message ?? "Request validation failed.";
    return reply.status(400).send({
      error: {
        code: "VALIDATION_ERROR",
        message: `${field}: ${detail}`,
        details: error.flatten(),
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
    timestamp: new Date().toISOString(),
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
