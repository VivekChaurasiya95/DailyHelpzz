# DailyHelpz — Pre-Development Package

**Purpose:** Preserve the product direction and provide a practical handoff for a later implementation session.  
**Context:** WeMakeDevs-style hackathon prototype.  
**Status:** Pre-development planning only — no implementation has started.

## Product in one sentence

**DailyHelpz is a family assistance and coordination platform that understands a family member's situation and helps coordinate appropriate, explicitly authorized assistance.**

The hackathon-facing framing is:

> **DailyHelpz — Autonomous Family Care Coordinator**

The broader product remains a family-oriented microservices ecosystem. The hackathon prototype must demonstrate one coherent workflow rather than attempting to ship every domain.

## Read these documents in order

1. `01_PRODUCT_BRIEF.md` — problem, users, value proposition and pitch.
2. `02_SCOPE_AND_REQUIREMENTS.md` — MVP boundary, functional requirements and exclusions.
3. `03_USER_FLOWS_AND_DEMO.md` — primary journeys and the live demo story.
4. `04_SYSTEM_ARCHITECTURE.md` — proposed architecture and service boundaries.
5. `05_DATA_MODEL_AND_API.md` — initial entities and API contract outline.
6. `06_INTELLIGENCE_AND_SAFETY.md` — decision orchestration, permissions and safe action rules.
7. `07_UI_UX_BLUEPRINT.md` — screens and interaction principles.
8. `08_BUILD_PLAN_AND_HANDOFF.md` — implementation order, acceptance criteria and unresolved decisions.

## What is decided vs. proposed

### Carried forward from prior discussion
- DailyHelpz is a family-oriented assistance ecosystem.
- 404Error is one component, not the identity of the whole product.
- The seven domains are: Local Discovery, Mobility Intelligence, Household Assistance, Family Connect, Health Management, Autonomous Assistance, and Emergency Response (404Error).
- Autonomous assistance may use elderly health context only when the relevant person has explicitly authorized access and use.
- The product direction is coordination: understand the situation, determine an appropriate next step, coordinate authorized help, and verify the outcome.

### Working hackathon decisions for this package
- Pitch the focused prototype as **Autonomous Family Care Coordinator**.
- Build a vertical slice around a family assistance request, context-aware plan, human approval, coordination and status tracking.
- Use seeded/mock service-provider data for the demo unless live integrations are confirmed and reliable.
- Demonstrate emergency escalation as a controlled simulation. Do not make real emergency calls or imply that the prototype is a certified emergency-response service.
- Keep the seven-domain ecosystem as the roadmap, not the hackathon implementation scope.

### Proposed technical defaults (confirm before coding)
- Web app: Next.js + TypeScript.
- API: Fastify + TypeScript.
- Data: PostgreSQL.
- Queue/cache: Redis with BullMQ, only where asynchronous jobs add value.
- AI: provider/model behind an adapter; structured outputs and deterministic policy checks.
- Deployment: AWS mapping is included as an option if the event track requires AWS. Confirm the exact hackathon rule before selecting services.

## Important implementation rule

Do not start by building seven microservices. Start with a modular monolith or a small number of deployable components with clear domain boundaries. Extract services only when the prototype proves a need.

## First implementation-session objective

By the end of the first session, agree on:
1. exact demo scenario,
2. screen list and navigation,
3. repository structure,
4. database schema,
5. API contracts,
6. the first end-to-end vertical slice.

Then implement one slice at a time. Do not scaffold every feature before validating the first flow.
