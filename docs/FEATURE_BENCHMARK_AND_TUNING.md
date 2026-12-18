# DailyHelpz — Feature Benchmark & Reverse-Engineering Tuning Guide

**Purpose:** Document prominent features from existing family-care and elderly-assistance applications, and specify how each feature is adapted ("tuned") into **DailyHelpz** while preserving its consent-first, human-approved, and safety-bounded architecture.

---

## 1. Methodology

Rather than copying features verbatim from existing directories, trackers, or care hubs, DailyHelpz applies a **feature reverse-engineering** approach:

1. **Identify** the core user friction solved by leading family-care applications.
2. **Isolate** the underlying interaction pattern (e.g., claimable helper shifts, single-source status broadcasts, backup escalation).
3. **Tune** the pattern to DailyHelpz's core loop (**Request → Understand → Policy & Consent Check → Human Approval → Coordination Task → Audit Timeline**).
4. **Filter out** unsafe or out-of-scope mechanics (continuous background GPS tracking, medical diagnosis, unconsented data sharing).

> **Tooling Note:** For deeper technical inspection of compiled web bundles, Electron apps, or APKs, [morluto/rea](https://github.com/morluto/rea) (`npx rea-agents setup`) can be used locally to extract evidence-backed feature behavior.

---

## 2. Existing Applications Analyzed

| Application | Category | Primary Strength |
|---|---|---|
| **Caring Village** | All-in-one care hub | Shared care calendar, task lists, secure document vault, family messaging |
| **ianacare** | Care circle mobilization | Turning vague offers of help into concrete tasks; structured care navigation |
| **Lotsa Helping Hands** | Community & volunteer calendar | Sign-up shifts for rides, meals, and errands across family & neighbors |
| **CaringBridge** | Family status broadcasting | Single-source health journal updates to prevent repetitive texts/calls |
| **Connected Caregiver** | Care & medication hub | Collaborative family calendar paired with medication & vitals tracking |
| **Medisafe / MyTherapy** | Medication & health logs | Missed-dose alerts to designated family managers; printable visit summaries |
| **Life360** | Location & safety check-ins | Real-time GPS sharing and arrival/departure alerts |

---

## 3. Feature Extraction & Tuning Matrix

| Source App | Prominent Feature | Tuned DailyHelpz Feature | Consent & Safety Guardrail | Current Status |
|---|---|---|---|---|
| **Lotsa Helping Hands** | **Open "Who Can Help?" Shifts** (family/neighbors sign up for rides or errands) | **Claimable `CoordinationTask`s:** Any active `COORDINATOR` or `TRUSTED_CONTACT` (e.g., Priya Nair) can claim or reassign an approved task | Task only becomes claimable *after* an explicit `Approval` record exists | Planned enhancement |
| **ianacare** | **Guided Next-Step Checklists** | **Structured `AssistancePlan`:** Converts plain-language requests into allowlisted steps (`SHOW_PROVIDER_OPTIONS`, `CONFIRM_TIME_WINDOW`, `ASK_TRANSPORT_NEED`, `NOTIFY_FAMILY_COORDINATOR`) | Deterministic server-side policy (`policy.ts`) enforces schema & approval | **Implemented** |
| **CaringBridge** | **Single-Source Status Updates** | **Family Status Digest:** Surface key `ActivityEvent` milestones (`PLAN_APPROVED`, `TASK_COMPLETED`) as a plain-language family update feed | Only non-sensitive operational summaries are written to `ActivityEvent` | **Partially implemented** (audit feed exists) |
| **Caring Village** | **Shared Care Profile & Preferences** | **Consented Care Context Card:** Store structured preferences (preferred clinic, accessibility notes, contact method) on `MemberProfile` | Gated by active `ASSISTANCE_NOTES` `ConsentGrant`; hidden immediately on revocation | **Implemented** (notes field) |
| **Medisafe** | **Missed-Action Escalation** | **Backup Contact Reassignment:** Allow escalating/reassigning an `IN_PROGRESS` task to a `TRUSTED_CONTACT` if the primary coordinator is unavailable | Requires active `CONTACT_COORDINATION` consent; no medical dosing claims | Planned enhancement |
| **Life360** | **Arrival & Location Sharing** | **Purpose-Bound Pickup Location Share:** Optional one-time location share for transport or urgent-concern simulation | Continuous GPS tracking excluded; requires explicit `LOCATION_SHARE` grant + per-action confirmation | **Implemented** in Urgent Demo |

---

## 4. Prioritized Tuned Features to Build Next

### F1 — Claimable & Reassignable Coordination Tasks *(from Lotsa Helping Hands / ianacare)*
- **Why:** Currently, approved `CoordinationTask`s auto-assign to the `COORDINATOR` (`Aarav Sharma`). Allowing a `TRUSTED_CONTACT` (`Priya Nair`) to claim a transport or clinic-accompaniment task demonstrates real multi-member family teamwork.
- **Implementation Touchpoints:**
  - `apps/api`: Add `POST /api/coordination-tasks/:taskId/claim` and `POST /api/coordination-tasks/:taskId/reassign` checking `assertFamilyMember`.
  - `apps/web`: Add "Claim task" / "Reassign to Priya" buttons on `/requests/[requestId]`.

### F2 — Structured Consented Care Context *(from Caring Village)*
- **Why:** Judges can immediately see why context matters when `Meera Sharma` has structured fields (e.g., *Preferred Clinic*, *Accessibility Needs*, *Preferred Time Window*) that disappear when `ASSISTANCE_NOTES` consent is revoked.
- **Implementation Touchpoints:**
  - `apps/api`: Add optional structured fields to `MemberProfile` gated by `ASSISTANCE_NOTES` in `families.routes.ts` and `consent.routes.ts`.
  - `apps/web`: Render the Care Context card on `/family/[profileId]` and reference it in `/requests/[requestId]`.

### F3 — Family Status Broadcast Digest *(from CaringBridge)*
- **Why:** Reduces "what's the latest?" calls by turning completed coordination steps into a clean, readable family update on the Home screen.
- **Implementation Touchpoints:**
  - `apps/web`: Add a "Latest Family Updates" summary banner on `/` highlighting completed requests and active tasks.

---

## 5. Explicit Exclusions (What We Will Not Copy)

To stay true to DailyHelpz's safety and MVP boundaries (`02_SCOPE_AND_REQUIREMENTS.md`):
- **No continuous background GPS tracking** (unlike Life360).
- **No medical diagnosis, symptom triage, or drug-interaction advice** (unlike Medisafe/MyTherapy).
- **No unconsented document or health-record vault** (unlike Caring Village's broad file storage).
- **No real outbound emergency dispatch** (404Error remains a clearly labelled simulation).

