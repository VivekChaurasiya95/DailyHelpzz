<div align="center">

<!-- Animated Header -->
<a href="https://github.com/VivekChaurasiya95/DailyHelpzz">
  <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=700&size=28&duration=3200&pause=900&color=1B6B52&center=true&vCenter=true&width=760&lines=DailyHelpz+%E2%80%94+Family+Care+%26+Service+Coordination;Consent-First+AI+Planning+%2B+Human+Approval;Live+Ola+Maps+%2B+Provider+Insights+%26+Notifications" alt="DailyHelpz Animated Banner" />
</a>

<p align="center">
  <strong>A dynamic, consent-first mobile & web platform connecting families with verified local service providers through AI-assisted planning, human-in-the-loop approval, live Ola Maps, and real-time provider coordination.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo SDK 58" />
  <img src="https://img.shields.io/badge/React%20Native-0.88-61DAFB?style=for-the-badge&logo=react&logoColor=black" alt="React Native" />
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Fastify-5-202020?style=for-the-badge&logo=fastify&logoColor=white" alt="Fastify 5" />
  <img src="https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma & PostgreSQL" />
  <img src="https://img.shields.io/badge/Ola%20Maps-MapLibre%20GL-1B6B52?style=for-the-badge&logo=mapbox&logoColor=white" alt="Ola Maps" />
  <img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge" alt="MIT License" />
</p>

</div>

---

## Why DailyHelpz?

Coordinating everyday and urgent help for parents, elders, or busy households (clinic visits, local transport, household help, urgent support) usually breaks down across scattered chats, unverified phone numbers, and zero visibility into who confirmed what. At the same time, freely sharing sensitive health or care notes creates real privacy risks.

**DailyHelpz** replaces guesswork with a **dynamic, zero-hardcoded, multi-role coordination platform**:
- Every user signs up dynamically, creates or joins a **Family Care Circle** via invite code (`DHZ-XXXXXX`), and manages **granular, revocable permissions**.
- Every service provider registers with their real contact details, service area, operating hours, rates, and address — **automatically geocoded** onto live Ola Maps.

---

## Core Features

| Feature | How It Works |
| :--- | :--- |
| **Dynamic Dual-Role Auth** | Separate sign-up and sign-in flows for **Family Members** (create/join a family via invite code, manage member roles) and **Service Providers** (custom profile, rates, service area, and auto-geocoded address). |
| **Consent-First Privacy Engine** | Granular, revocable permissions (`Assistance notes`, `Contact coordination`, `Location sharing`, `Provider summary sharing`) with `AES-256-GCM` field-level encryption for sensitive care notes. |
| **AI Planning + Human Approval** | Plain-language requests are structured by a pluggable `AiPlanAdapter` (with deterministic fallback) and validated by a strict server-side policy engine (`evaluatePlanPolicy`). Nothing is dispatched without explicit human approval. |
| **Live In-App Ola Maps & Geocoding** | Renders Ola Maps vector tiles via MapLibre GL inside native WebViews / isolated web iframes. Users can mark any entered address or use GPS, tap the map to **enlarge it in-app**, and view route lines without leaving the app. |
| **SMS-First → Call Gate & Auto-Fallback** | Dispatches structured booking summaries via device-native SMS (`expo-sms`), unlocks direct calling (`tel:`) after confirmation, and **automatically re-routes** to the next-closest provider if a provider declines. |
| **Service Provider Insights & Notifications** | Providers get a live dashboard with **Services Performed**, **Accepted Jobs**, **Average Rating**, **Pending Alerts**, an **In-App Notification Inbox** (instant Accept / Reject), and **1–5 Star Family Reviews**. |
| **Full Family Activity Timeline** | Every consent change, plan approval, task claim, provider response, and rating is logged in `ActivityEvent` for complete family transparency. |

---

## System Architecture

### 1. Application & Data Flow

```mermaid
flowchart LR
    subgraph Clients["Client Layer (Dynamic Multi-Platform)"]
        M["Expo Mobile App (SDK 58)\niOS · Android · Web"]
        W["Next.js 15 Web App\nApp Router + Tailwind CSS"]
    end

    subgraph Shared["Shared Monorepo Packages"]
        C["@dailyhelpz/contracts\nZod Schemas & DTOs"]
        S["@dailyhelpz/shared\nOla Maps · Geocoding · Labels"]
        CFG["@dailyhelpz/config\nEnv Validation"]
    end

    subgraph Backend["Fastify 5 Modular API"]
        AUTH["Identity & Provider Portal\nHMAC Auth · Insights · Notifications"]
        FAM["Families & Consent\nInvite Codes · AES-256-GCM · Scopes"]
        REQ["Requests & AI Planner\nAiPlanAdapter · Policy Engine"]
        COORD["Coordination & Reviews\nDistance Match · Auto-Fallback · Ratings"]
    end

    subgraph External["Data & Geo Services"]
        DB[("PostgreSQL 16\nPrisma ORM")]
        OLA["Ola Maps API\nVector Tiles + Geocoding"]
        DEV["Device Native\nGPS · SMS · Dialer"]
    end

    M --> Shared
    W --> Shared
    M <-->|HTTPS + Bearer JWT/HMAC| Backend
    W <-->|HTTPS + Bearer JWT/HMAC| Backend
    M <--> DEV
    Backend <--> DB
    Backend <--> OLA
    M <--> OLA
    W <--> OLA
```

### 2. End-to-End Request & Provider Coordination Loop

```mermaid
sequenceDiagram
    autonumber
    actor Family as Family Member
    participant App as DailyHelpz App
    participant API as Fastify API + Policy Engine
    participant DB as PostgreSQL
    participant Provider as Service Provider Portal

    Family->>App: Submit plain-language request
    App->>API: POST /api/assistance-requests + /understand
    API->>DB: Load only consented family context
    API-->>App: Structured plan + clarifying questions
    Family->>App: Select/auto-match nearest provider & Approve
    App->>API: POST /api/plans/:planId/approve
    API->>DB: Persist Approval + CoordinationTask
    API-->>Provider: Live In-App Notification (Pending Alert)
    alt Provider Accepts
        Provider->>API: POST /api/provider-portal/tasks/:id/respond (ACCEPTED)
        API-->>Family: Connected (SMS + Call unlocked)
        Family->>API: POST /api/coordination-tasks/:id/review (1-5 Stars)
    else Provider Declines
        Provider->>API: POST /api/provider-portal/tasks/:id/respond (DECLINED)
        API->>DB: Exclude provider & auto-route to next-closest match
    end
```

---

## AWS & Cloud Deployment Architecture

DailyHelpz is currently deployed with **Render** (Fastify API + PostgreSQL) and **Vercel** (Next.js Web), and is architected cleanly for **AWS production deployment**:

```mermaid
flowchart TD
    Users["Mobile (Expo / EAS) & Web Users"] --> CF["Amazon CloudFront + S3 / AWS Amplify\nStatic Web & CDN Edge Caching"]
    Users --> ALB["AWS Application Load Balancer\nHTTPS / TLS Termination"]
    ALB --> ECS["AWS ECS Fargate / AWS App Runner\nFastify API Containers (apps/api)"]

    ECS --> RDS[("Amazon RDS for PostgreSQL\nMulti-AZ Managed Database")]
    ECS --> KMS["AWS KMS & Secrets Manager\nAUTH_SECRET · ENCRYPTION_KEY · DB Creds"]
    ECS --> Bedrock["Amazon Bedrock (via AiPlanAdapter)\nStructured Assistance Plan Reasoning"]
    ECS --> SNS["Amazon SNS\nTransactional SMS & Urgent Alerts"]
    ECS --> CW["Amazon CloudWatch\nStructured Fastify Logs & Health Metrics"]
```

| AWS Service | Role in DailyHelpz Cloud Architecture |
| :--- | :--- |
| **Amazon RDS (PostgreSQL)** | Managed relational storage for families, consent grants, encrypted assistance notes, coordination tasks, providers, and reviews. |
| **AWS ECS Fargate / App Runner** | Serverless container runtime for the `apps/api` Fastify service with `/health` check monitoring and zero-downtime rolling deploys. |
| **AWS KMS & Secrets Manager** | Stores `DATABASE_URL`, `AUTH_SECRET`, `ENCRYPTION_KEY` (used for `AES-256-GCM` note encryption), and `OLA_MAPS_API_KEY`. |
| **Amazon Bedrock** | Pluggable behind `AiPlanAdapter` for privacy-scoped natural-language request understanding and follow-up question reasoning. |
| **Amazon SNS** | Server-side SMS notifications and fallback alerts complementing device-native `expo-sms`. |
| **Amazon CloudFront + S3 / Amplify** | Global edge delivery for the Next.js web dashboard (`apps/web`) and Expo web assets. |
| **Amazon CloudWatch** | Centralized Fastify request logging, latency tracking, and error alerting. |

---

## Tech Stack

- **Mobile App (`apps/mobile`):** Expo SDK `58`, React Native `0.88`, React `19.3`, Expo Router `58`, `expo-location`, `expo-sms`, `expo-haptics`, `react-native-webview`, `lucide-react-native`
- **Web App (`apps/web`):** Next.js `15` (App Router), React `19`, Tailwind CSS `v4`, `lucide-react`
- **Backend API (`apps/api`):** Fastify `5`, TypeScript, Prisma ORM `6`, PostgreSQL `16`, Zod `3`, `AES-256-GCM` + `HMAC-SHA256`
- **Maps & Geo (`packages/shared`):** Ola Maps Vector Tiles, MapLibre GL JS `4.7.1`, Ola Maps Geocoding API (with Nominatim fallback)
- **Monorepo & Testing:** `pnpm` workspaces, Vitest (`apps/api`), TypeScript `tsc`

---

## Monorepo Structure

```text
DailyHelpz/
├── apps/
│   ├── api/                 # Fastify + Prisma + PostgreSQL API server
│   ├── mobile/              # Expo SDK 58 mobile & web app (iOS, Android, Web)
│   └── web/                 # Next.js 15 web dashboard
├── packages/
│   ├── contracts/           # Shared Zod schemas & API DTOs
│   ├── config/              # Environment loader & validation
│   └── shared/              # Ola Maps HTML builder, geocoding, label formatting
├── docs/                    # Architecture specs & feature guides
├── docker-compose.yml       # Local PostgreSQL 16 service
├── render.yaml              # Render Blueprint (API + managed Postgres)
└── pnpm-workspace.yaml      # Workspace configuration
```

---

## Local Setup Guide

### Prerequisites
- **Node.js** `>= 20`
- **pnpm** `>= 10` (`npm install -g pnpm`)
- **Docker Desktop** (for local PostgreSQL) or a PostgreSQL connection string
- **Expo Go (SDK 58)** on Android/iOS (for physical device testing)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/VivekChaurasiya95/DailyHelpzz.git
cd DailyHelpz
pnpm install
```

### 2. Configure Environment Variables

Create the environment files from `.env.example`:

- **Root & API (`.env` and `apps/api/.env`):**
```env
DATABASE_URL="postgresql://dailyhelpz:dailyhelpz_dev@localhost:5432/dailyhelpz?schema=public"
AI_PROVIDER="fallback"
AUTH_SECRET="replace-with-a-random-32-char-secret"
ENCRYPTION_KEY="replace-with-a-64-char-hex-key"
APP_BASE_URL="http://localhost:3000"
API_BASE_URL="http://localhost:3001"
OLA_MAPS_API_KEY="your-ola-maps-api-key"
PORT=3001
```

- **Mobile (`apps/mobile/.env`):**
```env
EXPO_PUBLIC_API_BASE_URL="http://localhost:3001"
EXPO_PUBLIC_OLA_MAPS_API_KEY="your-ola-maps-api-key"
```
*(Tip: Point `EXPO_PUBLIC_API_BASE_URL` to your deployed Render URL or local LAN IP when testing on a physical phone via Expo Go.)*

- **Web (`apps/web/.env.local`):**
```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:3001"
NEXT_PUBLIC_OLA_MAPS_API_KEY="your-ola-maps-api-key"
```

### 3. Build Shared Packages & Push Database Schema

```bash
pnpm --filter "./packages/*" build
docker compose up -d
pnpm --filter @dailyhelpz/api prisma:generate
pnpm --filter @dailyhelpz/api exec prisma db push
```

### 4. Start the Applications

Run each service in a separate terminal:

```bash
# 1. Fastify API (http://localhost:3001)
pnpm --filter @dailyhelpz/api dev

# 2. Expo Mobile App (scan QR with Expo Go SDK 58 or press 'w' for Web)
pnpm --filter @dailyhelpz/mobile start -c

# 3. (Optional) Next.js Web Dashboard (http://localhost:3000)
pnpm --filter @dailyhelpz/web dev
```

---

## Verification & Quality Checks

```bash
pnpm --filter "./packages/*" build
pnpm -r typecheck
pnpm --filter @dailyhelpz/api test
pnpm --filter @dailyhelpz/web build
```

---

## License

Licensed under the [MIT License](LICENSE).
