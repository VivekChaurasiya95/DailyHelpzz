# 03 — User Flows and Demo Script

## 1. Primary story

**Scenario:** An elderly parent needs help arranging a non-emergency clinic visit. Their adult child is away from home. The parent submits a request. DailyHelpz uses only the family's consented profile context to prepare a plan, asks for approval where needed, coordinates the next step and keeps both people informed.

This is a coordination scenario, not a medical diagnosis scenario.

## 2. Main journey

1. Adult child opens the family dashboard.
2. Dashboard shows the parent as a family member and displays the consented context available to the app.
3. Parent submits: “I need help arranging a clinic visit tomorrow.”
4. DailyHelpz identifies the request as `MEDICAL_VISIT_COORDINATION`, not a diagnosis.
5. The system creates a plan:
   - confirm preferred time window;
   - show a sample shortlist of nearby clinics;
   - ask whether transport help is needed;
   - notify the designated family coordinator after approval.
6. Parent reviews the plan and approves the information-sharing/coordination step.
7. Adult child receives an in-app notification or sees the request on the family dashboard.
8. Coordinator selects a provider option and confirms the next step.
9. Request status changes to `IN_PROGRESS`, then `COMPLETED` in the demo.
10. Activity timeline records the request, plan, approval and completion.

## 3. Alternate journey: urgent concern

A member reports a concerning situation. DailyHelpz must not diagnose. It should:
- display a clear emergency guidance message directing the user to local emergency services when immediate danger may exist;
- surface the user's configured emergency contacts;
- ask for confirmation before sharing location or contacting a trusted person, unless a separately configured and legally reviewed emergency protocol applies;
- record the escalation attempt and result.

For the hackathon, this flow is a **simulation only**. Do not place real calls or represent the system as an emergency dispatch service.

## 4. Three-minute judge demo

### 0:00–0:30 — Problem
Explain that family support is fragmented across calls, messaging, maps and service apps.

### 0:30–1:00 — Family context
Open the family dashboard. Show the parent, coordinator and scoped consent status.

### 1:00–1:40 — Request understanding
Submit the clinic-visit request. Show the structured intent and the plan generated from permitted context.

### 1:40–2:20 — Human approval
Show the exact action to be taken and what information will be shared. Approve it. Demonstrate that the action is not executed before approval.

### 2:20–2:50 — Coordination and follow-up
Show the coordinator notification, request status and activity timeline.

### 2:50–3:00 — Product vision
Explain that Local Discovery, Mobility Intelligence, Household Assistance, Health Management and 404Error are future domains connected by the same orchestration layer.

## 5. Demo reliability checklist

- Use seeded data and a deterministic demo path.
- Preload the family and sample provider records.
- Have a non-AI fallback plan if the model/API is unavailable.
- Do not depend on a real SMS, phone call or emergency integration.
- Show visible “Demo data” labels on sample providers.
- Ensure approval state is persisted and can be inspected.
- Test the complete flow from a fresh browser session.
- Prepare screenshots or a short recording as backup, but prefer a live flow.

## 6. What the judges should remember

DailyHelpz does not merely list services. It helps a family move from a request to an approved, coordinated and trackable response.
