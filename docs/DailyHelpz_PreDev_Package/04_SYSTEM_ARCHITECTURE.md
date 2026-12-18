# 04 — System Architecture

## 1. Architecture decision

For a short hackathon, begin with a **modular monolith** (or a small web + API deployment), not seven microservices.

Keep domain boundaries explicit in code. Extract independently deployable services only when there is a demonstrated need.

## 2. Logical architecture

```mermaid
flowchart TB
    U[Family Member / Coordinator] --> WEB[Next.js Web App]
    WEB --> API[Fastify API]
    API --> AUTH[Authentication & Authorization]
    API --> FAM[Family Module]
    API --> REQ[Assistance Request Module]
    API --> ORCH[Orchestration Module]
    API --> CONS[Consent & Policy Module]
    API --> AUD[Activity / Audit Module]
    ORCH --> AI[AI Adapter]
    ORCH --> RULES[Deterministic Policy Checks]
    ORCH --> TASKS[Coordination Tasks]
    FAM --> DB[(PostgreSQL)]
    REQ --> DB
    CONS --> DB
    AUD --> DB
    TASKS --> DB
    API --> CACHE[(Redis / Queue - optional)]
    TASKS --> NOTIFY[Notification Adapter]
    NOTIFY --> DEMO[In-app Demo Notification]
```

## 3. Proposed stack

| Layer | Proposed choice | Why |
|---|---|---|
| Frontend | Next.js + TypeScript | Fast UI iteration and responsive app |
| Backend | Fastify + TypeScript | Lightweight API and explicit schemas |
| Database | PostgreSQL | Relational family, consent, request and audit data |
| ORM | Prisma or Drizzle | Choose one; do not mix ORMs |
| Queue | Redis + BullMQ (optional) | Async notification/retry only if needed |
| AI | Model provider behind an adapter | Avoid coupling product logic to one vendor |
| Validation | Zod or Fastify JSON Schema | Validate inputs and model outputs |
| Deployment | AWS or another event-approved platform | Confirm hackathon constraints first |

The stack is a proposal, not a previously locked decision. Choose the ORM and hosting target at the start of implementation.

## 4. Suggested code modules

```text
apps/
  web/
  api/
packages/
  contracts/
  config/
  shared/
```

Backend modules:
- `identity` — users, sessions and roles;
- `families` — family spaces and memberships;
- `profiles` — basic member profiles and preferences;
- `consent` — scoped permissions and revocation;
- `assistance-requests` — request creation and lifecycle;
- `orchestration` — intent extraction, plan generation and policy checks;
- `coordination` — tasks and notification adapters;
- `activity` — audit and user-visible timeline;
- `providers` — seeded local provider data for the demo.

Do not create a separate deployable service for each module initially.

## 5. AWS mapping (only if required by the event)

| Need | AWS option | Notes |
|---|---|---|
| Web hosting | AWS Amplify or container hosting | Select based on deployment constraints |
| API hosting | ECS/Fargate or App Runner | Avoid complex infrastructure for a short demo |
| Relational database | Amazon RDS for PostgreSQL | Use managed DB if available |
| Authentication | Amazon Cognito | Only if it can be configured in time |
| Object storage | Amazon S3 | Only if files are in scope |
| Notifications | Amazon SNS | Keep a local/in-app fallback |
| Queue | Amazon SQS | Use only for real async jobs |
| AI | Amazon Bedrock | Model availability, region and quota must be checked |
| Secrets | AWS Secrets Manager or Parameter Store | Never hardcode credentials |

If AWS is not a judging requirement, do not force every AWS service into the architecture. Use the simplest reliable deployment and explain the architecture honestly.

## 6. Key architectural rules

- The AI model proposes structured intent and a plan; it does not own authorization.
- Deterministic server-side policy checks decide whether an action is allowed.
- Every consequential action has an approval record or a separately defined emergency policy.
- Notification and provider integrations sit behind adapters so they can be mocked.
- Store the source and timestamp of context used to generate a plan.
- Persist state transitions; do not rely on frontend-only status.
- Use idempotency keys for actions that may be retried.
