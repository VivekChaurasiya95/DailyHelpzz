# 08 — Build Plan and Implementation Handoff

## 1. Before coding: decisions to lock

At the start of the implementation session, confirm:
- hackathon submission deadline and exact judging rubric;
- whether AWS usage is mandatory, optional or limited to a particular service/open-source project;
- whether the deliverable must be web, mobile or either;
- team size and ownership;
- final demo scenario;
- deployment target and available credentials/quotas.

Do not assume the AWS mapping in this package is a hackathon requirement until the official rules are checked.

## 2. Suggested implementation sequence

### Phase 0 — Project decisions
- Confirm scope and stack.
- Choose one ORM.
- Define environment variables.
- Create repository and basic app/API health checks.

### Phase 1 — Data foundation
- Define User, Family, FamilyMembership and MemberProfile.
- Add ConsentGrant.
- Add AssistanceRequest, AssistancePlan, Approval, CoordinationTask and ActivityEvent.
- Seed fictional demo data.
- Verify relations and constraints before building the UI.

### Phase 2 — First vertical slice
- Family dashboard.
- Create assistance request.
- Persist request.
- Display request detail and status.

### Phase 3 — Intelligence workflow
- Define strict request/plan schemas.
- Add model adapter.
- Validate model output.
- Add deterministic policy and consent checks.
- Provide manual fallback.

### Phase 4 — Approval and coordination
- Approval/rejection endpoints.
- Create coordination task only after valid approval.
- Add in-app notification/activity event.
- Add request timeline.

### Phase 5 — Demo polish
- Add sample provider shortlist if time allows.
- Add simulated 404Error flow with clear demo label.
- Complete loading/error/empty states.
- Test full demo path from a fresh session.

### Phase 6 — Deployment and presentation
- Deploy reliably.
- Verify environment configuration and secrets.
- Prepare a 3-minute demo.
- Prepare a short architecture explanation and honest limitations.

## 3. Suggested task breakdown

| Task | Output | Depends on |
|---|---|---|
| T01 Confirm hackathon constraints | Locked event assumptions | None |
| T02 Agree domain model | Entity/relationship decision | T01 |
| T03 Bootstrap web and API | Running app and health endpoint | T01 |
| T04 Implement family foundation | Family dashboard API/UI | T02–T03 |
| T05 Implement assistance request | Persisted request flow | T04 |
| T06 Implement plan schema and adapter | Validated structured plan | T05 |
| T07 Implement consent/policy checks | Server-side authorization | T02 |
| T08 Implement approval workflow | Approved task creation | T06–T07 |
| T09 Implement timeline | Visible audit/activity | T08 |
| T10 Add demo providers/escalation | Optional polished demo | T09 |
| T11 Deploy and rehearse | Stable presentation | T09–T10 |

## 4. Definition of done for the MVP

The MVP is ready when:
- a family dashboard loads seeded members;
- a member can submit an assistance request;
- the request is persisted;
- the system returns a schema-valid plan or safe fallback;
- the plan identifies the context it used;
- no consequential coordination action occurs before valid approval;
- an approved plan creates a trackable task;
- the activity timeline records the lifecycle;
- consent revocation blocks future use of that context;
- the complete demo works from a clean session;
- demo data and simulated integrations are clearly labelled.

## 5. Repository structure proposal

```text
dailyhelpz/
  apps/
    web/
    api/
  packages/
    contracts/
    config/
    shared/
  docs/
    pre-dev/
  .env.example
  README.md
```

Keep the first implementation small. Add packages only when there is a real shared responsibility.

## 6. Environment variables (names only)

```text
DATABASE_URL=
REDIS_URL=
AI_PROVIDER=
AI_API_KEY=
AI_MODEL=
APP_BASE_URL=
API_BASE_URL=
```

Add AWS-specific variables only after the deployment choice is confirmed. Never commit actual credentials.

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Scope too broad | Protect P0 scope; defer other domains |
| AI output unreliable | Strict schema, deterministic checks, fallback |
| AWS setup consumes time | Confirm requirement early; keep local path runnable |
| External integrations fail | Adapter + in-app demo notification |
| Emergency claim is unsafe | Simulation only; explicit limitations |
| Consent logic is superficial | Enforce permissions server-side and test revocation |
| Demo data looks real | Persistent visible “Demo data” labels |
| Too much architecture too early | Modular monolith; one vertical slice at a time |

## 8. First task for the next session

Do not start by generating all files or writing all routes.

Start by agreeing on the exact primary demo journey. Then design the database models one by one, validate the relationships, and implement the first end-to-end slice. Keep the product architecture visible, but let the implementation proceed incrementally.
