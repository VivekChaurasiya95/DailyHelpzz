# DailyHelpz — Autonomous Family Care Coordinator

**DailyHelpz** is a consent-first family assistance and care coordination platform. Instead of acting as another isolated service directory or continuous tracking app, it helps families move from a plain-language request to a context-aware plan, explicit human approval, coordinated action, and a transparent audit timeline.

> **Demo & Safety Boundaries:** This prototype uses seeded fictional family and provider data (`isDemoData: true`). All urgent-concern escalations (the **404Error** simulation module) are controlled simulations only—no real emergency calls or medical diagnoses are performed.

---

## Key Features

- **Consent-First Care Context (`ConsentGrant`):** Scoped, purpose-bound, and revocable permissions (`ASSISTANCE_NOTES`, `CONTACT_COORDINATION`, `LOCATION_SHARE`). Revoking `ASSISTANCE_NOTES` immediately hides structured care preferences (preferred clinic, accessibility needs, preferred time window) from both the UI and the planner.
- **Request → Plan → Policy → Approval Loop:**
  - Plain-language assistance requests (e.g., *"I need help arranging a clinic visit tomorrow."*) are converted into a structured `AssistancePlan` by a pluggable `AiPlanAdapter` (with a deterministic rule-based fallback so the workflow works reliably offline).
  - A deterministic server-side policy engine (`evaluatePlanPolicy`) validates outputs against a strict Zod schema, strips unconsented context, and forces `requiresApproval: true` on consequential actions.
  - No `CoordinationTask` or coordinator notification is created until an explicit `Approval` record is persisted.
- **Claimable & Reassignable Coordination Tasks:** Approved tasks can be claimed by active family members or reassigned to a backup contact (e.g., a trusted neighbor) and tracked through completion.
- **Family Status Digest & Audit Timeline:** Every consent change, plan generation, approval, task claim/reassignment, and completion is recorded in `ActivityEvent` with actor and timestamp.
- **Controlled Urgent-Concern Simulation (404Error):** Dedicated simulation flow with local emergency guidance, explicit confirmation, and optional `LOCATION_SHARE`-gated preview.

---

## Monorepo Architecture

```text
DailyHelpz/
├── apps/
│   ├── api/            # Fastify + TypeScript + Prisma + PostgreSQL modular monolith
│   ├── mobile/         # Expo (React Native) cross-platform app (iOS, Android, Web)
│   └── web/            # Next.js (App Router) + Tailwind CSS web dashboard
├── packages/
│   ├── contracts/      # Shared Zod schemas, enums, and API DTOs
│   ├── config/         # Environment validation (loadApiEnv)
│   └── shared/         # Shared errors and demo persona constants
├── docs/
│   ├── DailyHelpz_PreDev_Package/       # Product, architecture, safety & UX specs
│   └── FEATURE_BENCHMARK_AND_TUNING.md  # Reverse-engineered feature tuning guide
├── docker-compose.yml  # Local PostgreSQL 16 container
├── pnpm-workspace.yaml
└── package.json
```

---

## Tech Stack

- **Mobile App:** Expo (~52), React Native, Expo Router, `lucide-react-native`, `expo-haptics`
- **Web App:** Next.js 15 (App Router), React 19, Tailwind CSS v4, `lucide-react`
- **Backend API:** Fastify 5, TypeScript, Zod, Prisma ORM
- **Database:** PostgreSQL 16 (via Docker Compose)
- **Testing:** Vitest (`apps/api`)

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20`
- **pnpm** `>= 9`
- **Docker Desktop** (for local PostgreSQL)

### 1. Install Dependencies

```powershell
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in the repository root and in `apps/api/.env`:

```powershell
Copy-Item .env.example .env
Copy-Item .env.example apps/api/.env
```

Default local settings in `.env.example`:

```env
DATABASE_URL="postgresql://dailyhelpz:dailyhelpz_dev@localhost:5432/dailyhelpz?schema=public"
AI_PROVIDER="fallback"
APP_BASE_URL="http://localhost:3000"
API_BASE_URL="http://localhost:3001"
NEXT_PUBLIC_API_BASE_URL="http://localhost:3001"
PORT=3001
```

### Ola Maps

Set `EXPO_PUBLIC_OLA_MAPS_API_KEY` in `apps/mobile/.env.local` and
`NEXT_PUBLIC_OLA_MAPS_API_KEY` in `apps/web/.env.local`, then restart the dev servers.
These client keys are included in the app bundle; configure appropriate restrictions
and quotas in the Ola Maps console. Never commit local environment files.

Nearby Services, the web provider directory, and selected-provider previews render
Ola vector tiles with MapLibre GL JS. Android/iOS use an Expo-compatible WebView;
Expo web and Next.js use an isolated iframe. The pinned MapLibre runtime loads from
unpkg and requires an internet connection and WebGL. Provider pins use seeded demo
coordinates. Nearby Services labels the demo home fallback when GPS is unavailable.
Directions buttons continue to open Google Maps externally.

### 3. Start PostgreSQL, Run Migrations & Seed Demo Data

```powershell
docker compose up -d
pnpm --filter @dailyhelpz/api prisma:generate
pnpm --filter @dailyhelpz/api prisma:migrate
pnpm --filter @dailyhelpz/api prisma:seed
```

The seed script populates the fictional **Sharma Family**:
- **Meera Sharma** (`user_meera`, `prof_meera`) — Elderly Parent (`MEMBER`)
- **Aarav Sharma** (`user_aarav`, `prof_aarav`) — Adult Child (`COORDINATOR`)
- **Priya Nair** (`user_priya`, `prof_priya`) — Trusted Neighbor (`TRUSTED_CONTACT`)
- **Demo Providers:** 3 sample clinics/transport partners marked `isDemoData: true`

### 4. Run the Applications

Start the Fastify API (`http://localhost:3001`):

```powershell
pnpm --filter @dailyhelpz/api dev
```

Start the Expo mobile app (`http://localhost:8081` or scan QR with Expo Go):

```powershell
pnpm --filter @dailyhelpz/mobile dev
```

*(Optional)* Start the Next.js web app (`http://localhost:3000`):

```powershell
pnpm --filter @dailyhelpz/web dev
```

---

## Verification & Checks

Run workspace typechecking, API unit tests, and production builds:

```powershell
pnpm -r typecheck
pnpm --filter @dailyhelpz/api test
pnpm -r build
```

---

## License

This project is licensed under the [MIT License](LICENSE).

