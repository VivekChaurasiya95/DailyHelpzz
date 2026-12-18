# 02 — Scope and Requirements

## 1. Hackathon objective

Deliver one convincing, end-to-end demonstration of a family assistance request being understood, planned, approved, coordinated and tracked.

**Primary success condition:** a judge can understand the problem and see the full workflow working in a few minutes.

## 2. MVP scope

### P0 — Must build

1. **Family space**
   - Create or load a demo family.
   - Show family members and their relationship/role.
   - Show consent status for relevant shared context.
2. **Member assistance profile**
   - Basic profile and preferred contact.
   - Optional, explicitly consented assistance notes.
   - No detailed medical record ingestion in the MVP.
3. **Assistance request**
   - A member submits a request in plain language or selects a request category.
   - Request has a status and timestamp.
4. **Context-aware assistance plan**
   - System extracts intent and urgency indicators.
   - System proposes a structured plan and explains the context used.
   - The plan must be validated by deterministic rules before display or execution.
5. **Approval and coordination**
   - User reviews the plan.
   - User explicitly approves or rejects the proposed action.
   - Approved action creates a coordination task and notification/activity event.
6. **Request tracking**
   - Show pending, approved, in-progress, completed, cancelled or escalated status.
   - Show an activity timeline.

### P1 — Build only if P0 is stable

- Seeded nearby clinic/pharmacy/service-provider results.
- Family notification simulation or working email/push integration if time permits.
- Basic map preview using mock coordinates or a verified maps integration.
- A controlled 404Error escalation simulation.

### P2 — Roadmap, not MVP

- Real ride booking.
- Real household-worker marketplace and payments.
- Live health-record integrations.
- Continuous location tracking.
- Autonomous outbound phone calls.
- Real emergency-service dispatch.
- Multi-city provider inventory.
- Full seven-domain microservice deployment.

## 3. Explicit exclusions and safety boundaries

- No real emergency call is placed by the hackathon prototype.
- No diagnosis, treatment recommendation or medical triage claim.
- No AI-only decision that triggers a consequential external action.
- No sharing of health or location data without explicit, scoped consent.
- No background tracking by default.
- No fabricated provider availability. Demo data must be labelled as sample/demo data.
- No assumption that an AI model can reliably determine medical severity from free text.

## 4. Functional requirements

| ID | Requirement | Priority | Acceptance evidence |
|---|---|---:|---|
| FR-01 | Load a demo family and member profiles | P0 | Family dashboard renders correct members |
| FR-02 | Display consent state for shared context | P0 | User can see what context is available |
| FR-03 | Submit an assistance request | P0 | Request is persisted and visible |
| FR-04 | Convert request into structured intent | P0 | UI shows category, summary and confidence/needs-review |
| FR-05 | Generate a proposed assistance plan | P0 | Plan has steps, rationale and required approvals |
| FR-06 | Enforce approval before coordination action | P0 | No action event occurs before approval |
| FR-07 | Track request lifecycle | P0 | Status and timeline update correctly |
| FR-08 | Record important decisions/actions | P0 | Audit/activity timeline is inspectable |
| FR-09 | Show demo provider options | P1 | Results clearly labelled sample data |
| FR-10 | Simulate 404Error escalation | P1 | Demo-only escalation path is visible and controlled |

## 5. Non-functional requirements

- Responsive web interface; mobile-first for the primary family-member flow.
- Clear loading, empty, error and retry states.
- Server-side validation for every mutation.
- Authentication/authorization boundaries even if the demo uses seeded accounts.
- Structured logs with request/correlation IDs.
- Secrets only in environment variables; never commit credentials.
- Persisted data should not rely solely on browser state.
- Every action should have an actor, timestamp, target and outcome.
- AI failure must not break the request workflow; provide a safe fallback/manual path.

## 6. Demo data

Create clearly fictional data:
- one family with 3–4 members;
- one elderly parent profile;
- one adult child acting as coordinator;
- one trusted contact;
- a small set of fictional service-provider records;
- one or two sample assistance requests.

Use fictional names, phone numbers and addresses. Do not use real health information.
