# 07 — UI/UX Blueprint

## 1. Visual direction

**Desired feel:** calm, trustworthy, modern, family-oriented and practical.

Use:
- light theme as the default;
- warm neutral surfaces with restrained blue/green accents;
- clear typography and generous spacing;
- compact, readable cards;
- strong hierarchy for request status and next actions;
- accessible contrast and large touch targets.

Avoid:
- neon or sci-fi AI styling;
- excessive gradients and glowing effects;
- cluttered super-app home screens;
- making emergency controls look like ordinary promotional cards;
- implying live provider availability when using sample data.

## 2. Primary navigation

Suggested mobile navigation:
- Home
- Requests
- Family
- Activity
- Profile

Keep emergency assistance visible but distinct from ordinary navigation. Do not make a visually dramatic emergency button that can be triggered accidentally.

## 3. Screen inventory

### S01 — Family Home
Purpose: show the family context and what needs attention.

Components:
- greeting and family selector;
- family member summary;
- open assistance requests;
- recent activity;
- “Request assistance” primary action;
- consent/status indicators.

### S02 — Family Member Detail
Purpose: inspect a member's basic profile and permissions.

Components:
- member identity and relationship;
- preferred contact method;
- consented assistance preferences;
- permission list with scope and status;
- edit/revoke controls for authorized users.

### S03 — New Assistance Request
Purpose: capture a request without making the user navigate categories first.

Components:
- natural-language request field;
- optional category chips;
- requester selector only when appropriate;
- submit action;
- clear privacy note about what context may be used.

### S04 — Understanding & Plan
Purpose: make the system's reasoning inspectable.

Components:
- interpreted request summary;
- detected intent label;
- missing information / clarifying question;
- context-used list;
- proposed action steps;
- safety note;
- edit, approve or reject controls.

### S05 — Approval Review
Purpose: show exactly what will happen.

Components:
- action summary;
- who will receive information;
- what information will be shared;
- why it is needed;
- approve and cancel actions.

### S06 — Request Detail / Timeline
Purpose: track the outcome.

Components:
- request status;
- step-by-step timeline;
- assigned coordinator;
- task details;
- retry or cancel action where valid.

### S07 — Emergency Coordination Demo
Purpose: demonstrate a controlled escalation concept.

Components:
- clear “Demo simulation” label;
- immediate-help guidance;
- configured emergency contacts;
- permission/confirmation step;
- simulated escalation timeline.

### S08 — Activity & Audit
Purpose: make coordination transparent.

Components:
- chronological events;
- actor and timestamp;
- action and outcome;
- filters by family member/request.

## 4. UX states to design

For every primary screen, cover:
- loading;
- empty;
- error;
- retry;
- success;
- permission denied;
- consent revoked;
- offline/connection issue.

## 5. Interaction rules

- Always distinguish “suggested” from “approved” and “executed.”
- Show the next useful action, not just a status badge.
- Keep the original request visible beside its interpreted summary.
- Explain which context was used.
- Make cancellation and revocation discoverable.
- Use plain language rather than technical AI terminology.
- Mark all seeded providers and simulated actions as demo data.
