# 06 — Intelligence, Authorization and Safety

## 1. The orchestration pattern

Carry forward the 404Error-inspired pattern:

**Observe → Understand → Decide → Orchestrate → Act → Verify**

For DailyHelpz, this pattern applies to routine assistance as well as carefully controlled escalation. 404Error remains the emergency-response component, not the entire product.

## 2. Separation of responsibilities

### AI layer may
- classify a user's request into an allowed intent category;
- summarize the request;
- identify missing information and ask clarifying questions;
- propose a plan using permitted context;
- explain why a step was suggested.

### AI layer may not
- grant itself access to health or location data;
- decide that consent exists;
- bypass approval;
- diagnose a condition;
- invent provider availability or emergency-service outcomes;
- execute arbitrary tools or arbitrary URLs.

### Deterministic policy layer must
- verify actor identity and family membership;
- verify scoped consent and purpose;
- validate the proposed action against an allowlist;
- determine whether approval is required;
- prevent duplicate or unauthorized execution;
- record the result.

## 3. Permission model

Consent must be:
- **specific:** identify the data/action scope;
- **purpose-bound:** state why it is used;
- **revocable:** allow the subject or authorized guardian flow to revoke it;
- **visible:** show the current status to relevant users;
- **time-bounded where appropriate:** support expiry.

Examples of separate scopes:
- view assistance preferences;
- share location for a specific assistance request;
- notify a named family coordinator;
- share a selected request summary with a provider.

Do not bundle all permissions into one broad “family access” toggle.

## 4. Approval matrix (initial proposal)

| Action | Default rule |
|---|---|
| Summarize a request | No external action; may proceed |
| Suggest providers from demo data | May proceed; label sample data |
| Share request details with family | Requires applicable consent and/or approval |
| Share location | Explicit, purpose-specific approval |
| Contact a provider | Explicit approval in MVP |
| Book transport or service | Explicit approval |
| Send emergency-contact notification | Explicitly configured policy and visible confirmation in MVP |
| Place emergency call | Not implemented in hackathon prototype |

## 5. Urgency and emergency handling

Do not treat an LLM-generated urgency label as a diagnosis or a reliable medical triage result.

For language that suggests immediate danger:
- show clear guidance to contact local emergency services directly;
- do not delay urgent real-world help while the app asks an AI model questions;
- present configured emergency contacts;
- only share location or other data under an applicable permission or legally reviewed emergency policy;
- log what the system attempted and whether it succeeded.

The hackathon demo must simulate this path. It must not place actual emergency calls or imply that the app can dispatch emergency responders.

## 6. Failure handling

- Model timeout: show a manual request path.
- Invalid model JSON: reject and retry once or use a deterministic fallback.
- Low confidence/ambiguous request: ask a clarifying question.
- Revoked consent: remove the context from subsequent plan generation and block related actions.
- Notification failure: show a retryable state; never mark as delivered without provider confirmation.
- Duplicate event: use idempotency key and avoid duplicate notifications/tasks.
- Provider data unavailable: show “No verified options available” rather than inventing results.

## 7. Auditability

For each consequential event record:
- actor;
- action;
- target;
- purpose;
- consent/approval reference;
- timestamp;
- outcome;
- integration reference, if any.

Avoid putting sensitive health details or full location coordinates into generic logs.
