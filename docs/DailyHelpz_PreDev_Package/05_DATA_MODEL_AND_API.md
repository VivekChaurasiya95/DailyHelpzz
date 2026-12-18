# 05 — Data Model and API Outline

This is an initial design, not a final Prisma/SQL schema. Confirm naming and constraints before writing migrations.

## 1. Core entities

### User
- `id`
- `displayName`
- `email` (unique where applicable)
- `createdAt`
- `updatedAt`

### Family
- `id`
- `name`
- `createdAt`

### FamilyMembership
- `id`
- `familyId`
- `userId`
- `role` (`OWNER`, `COORDINATOR`, `MEMBER`, `TRUSTED_CONTACT`)
- `status` (`ACTIVE`, `INVITED`, `REVOKED`)
- unique constraint on `(familyId, userId)`

### MemberProfile
- `id`
- `familyId`
- `userId` (nullable for a profile not yet linked to an account)
- `displayName`
- `relationshipLabel`
- `preferredContactMethod`
- `createdAt`
- `updatedAt`

### ConsentGrant
- `id`
- `familyId`
- `subjectProfileId`
- `granteeUserId`
- `scope` (e.g. `ASSISTANCE_NOTES`, `LOCATION_SHARE`, `CONTACT_COORDINATION`)
- `purpose`
- `status` (`GRANTED`, `REVOKED`, `EXPIRED`)
- `grantedAt`
- `expiresAt` (nullable)
- `revokedAt` (nullable)

### AssistanceRequest
- `id`
- `familyId`
- `requesterProfileId`
- `category`
- `originalMessage`
- `normalizedSummary`
- `urgencyLabel` (advisory only; never a medical diagnosis)
- `status`
- `createdAt`
- `updatedAt`

### AssistancePlan
- `id`
- `requestId`
- `version`
- `summary`
- `steps` (JSON or normalized child table)
- `contextReferences` (IDs/scopes, not copied sensitive payloads)
- `requiresApproval`
- `createdAt`

### Approval
- `id`
- `planId`
- `approverUserId`
- `decision` (`APPROVED`, `REJECTED`, `CANCELLED`)
- `approvedActionSummary`
- `createdAt`

### CoordinationTask
- `id`
- `requestId`
- `planId`
- `type`
- `status`
- `assignedToUserId` (nullable)
- `externalReference` (nullable)
- `createdAt`
- `updatedAt`

### ActivityEvent
- `id`
- `familyId`
- `requestId` (nullable)
- `actorUserId` (nullable for system event)
- `eventType`
- `summary`
- `metadata` (non-sensitive operational metadata)
- `createdAt`

### Provider (demo / future)
- `id`
- `name`
- `category`
- `addressLabel`
- `latitude` / `longitude` (optional demo coordinates)
- `isDemoData`
- `availabilityLabel` (do not imply live availability unless verified)

## 2. Important relationships

- Family has many FamilyMemberships and MemberProfiles.
- MemberProfile may be linked to a User account.
- ConsentGrant belongs to a subject profile and names a grantee and scope.
- AssistanceRequest belongs to a family and has one requester profile.
- AssistanceRequest has one or more AssistancePlans.
- AssistancePlan may have an Approval and one or more CoordinationTasks.
- ActivityEvent records important lifecycle events.

## 3. Request lifecycle

```text
SUBMITTED
   |
   v
UNDERSTANDING
   |
   v
PLAN_READY
   |
   +----> NEEDS_CLARIFICATION
   |
   v
AWAITING_APPROVAL
   |
   +----> REJECTED / CANCELLED
   |
   v
APPROVED
   |
   v
IN_PROGRESS
   |
   +----> FAILED / NEEDS_REVIEW
   |
   v
COMPLETED
```

Emergency escalation should be a distinct, explicitly controlled workflow rather than a generic request status.

## 4. API outline

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/families/:familyId` | Family dashboard data |
| GET | `/api/families/:familyId/members` | List members |
| GET | `/api/profiles/:profileId/consents` | View consent state |
| POST | `/api/assistance-requests` | Create request |
| GET | `/api/assistance-requests/:requestId` | Request details |
| POST | `/api/assistance-requests/:requestId/understand` | Generate structured intent/plan |
| POST | `/api/plans/:planId/approve` | Approve plan |
| POST | `/api/plans/:planId/reject` | Reject plan |
| POST | `/api/coordination-tasks/:taskId/complete` | Complete demo task |
| GET | `/api/families/:familyId/activity` | Activity timeline |

## 5. API contract rules

- Validate every body, parameter and query string.
- Enforce family membership and consent on the server, not just in the UI.
- Return stable error codes and human-readable messages.
- Never return health/location context to a caller without an applicable grant.
- Approval endpoint must be idempotent or reject duplicate decisions safely.
- Keep provider sample data visibly marked as demo data.
- Record actor, timestamp and action outcome for approval and coordination events.

## 6. Example structured plan

```json
{
  "intent": "MEDICAL_VISIT_COORDINATION",
  "summary": "Help arrange a clinic visit",
  "clarifyingQuestions": ["What time window works for you?"],
  "steps": [
    {
      "type": "SHOW_PROVIDER_OPTIONS",
      "requiresApproval": false
    },
    {
      "type": "NOTIFY_FAMILY_COORDINATOR",
      "requiresApproval": true
    }
  ],
  "contextUsed": ["preferred_contact_method"],
  "safetyNote": "This is coordination support, not medical advice."
}
```

Treat model output as untrusted input. Validate it against a strict schema and allowed action list before storing or displaying it.
