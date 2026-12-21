import { z } from "zod";

export const FamilyRoleSchema = z.enum([
  "OWNER",
  "COORDINATOR",
  "MEMBER",
  "TRUSTED_CONTACT",
]);
export type FamilyRole = z.infer<typeof FamilyRoleSchema>;

export const MembershipStatusSchema = z.enum(["ACTIVE", "INVITED", "REVOKED"]);
export type MembershipStatus = z.infer<typeof MembershipStatusSchema>;

export const ConsentScopeSchema = z.enum([
  "ASSISTANCE_NOTES",
  "LOCATION_SHARE",
  "CONTACT_COORDINATION",
  "PROVIDER_SUMMARY_SHARE",
]);
export type ConsentScope = z.infer<typeof ConsentScopeSchema>;

export const ConsentStatusSchema = z.enum(["GRANTED", "REVOKED", "EXPIRED"]);
export type ConsentStatus = z.infer<typeof ConsentStatusSchema>;

export const RequestCategorySchema = z.enum([
  "MEDICAL_VISIT_COORDINATION",
  "TRANSPORT_ASSISTANCE",
  "HOUSEHOLD_HELP",
  "URGENT_CONCERN",
  "GENERAL_ASSISTANCE",
]);
export type RequestCategory = z.infer<typeof RequestCategorySchema>;

export const RequestStatusSchema = z.enum([
  "SUBMITTED",
  "UNDERSTANDING",
  "PLAN_READY",
  "NEEDS_CLARIFICATION",
  "AWAITING_APPROVAL",
  "REJECTED",
  "CANCELLED",
  "APPROVED",
  "IN_PROGRESS",
  "FAILED",
  "NEEDS_REVIEW",
  "COMPLETED",
]);
export type RequestStatus = z.infer<typeof RequestStatusSchema>;

export const UrgencyLabelSchema = z.enum([
  "LOW",
  "NORMAL",
  "ELEVATED",
  "URGENT_REVIEW",
]);
export type UrgencyLabel = z.infer<typeof UrgencyLabelSchema>;

export const PlanStepTypeSchema = z.enum([
  "SHOW_PROVIDER_OPTIONS",
  "CONFIRM_TIME_WINDOW",
  "ASK_TRANSPORT_NEED",
  "NOTIFY_FAMILY_COORDINATOR",
  "SHARE_SUMMARY_WITH_PROVIDER",
]);
export type PlanStepType = z.infer<typeof PlanStepTypeSchema>;

export const ApprovalDecisionSchema = z.enum([
  "APPROVED",
  "REJECTED",
  "CANCELLED",
]);
export type ApprovalDecision = z.infer<typeof ApprovalDecisionSchema>;

export const TaskStatusSchema = z.enum([
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const EventTypeSchema = z.enum([
  "REQUEST_SUBMITTED",
  "PLAN_GENERATED",
  "PLAN_APPROVED",
  "PLAN_REJECTED",
  "TASK_CREATED",
  "TASK_CLAIMED",
  "TASK_REASSIGNED",
  "TASK_COMPLETED",
  "SMS_SENT",
  "SMS_CONFIRMED",
  "CALL_INITIATED",
  "NOTIFICATION_SENT",
  "CONSENT_GRANTED",
  "CONSENT_REVOKED",
  "EMERGENCY_SIMULATION_TRIGGERED",
]);
export type EventType = z.infer<typeof EventTypeSchema>;

export const PlanStepSchema = z.object({
  type: PlanStepTypeSchema,
  title: z.string().min(1).max(160),
  description: z.string().min(1).max(400),
  requiresApproval: z.boolean(),
  requiredConsentScope: ConsentScopeSchema.optional(),
});
export type PlanStep = z.infer<typeof PlanStepSchema>;

export const AssistancePlanOutputSchema = z.object({
  intent: RequestCategorySchema,
  summary: z.string().min(1).max(300),
  urgencyLabel: UrgencyLabelSchema,
  clarifyingQuestions: z.array(z.string().min(1).max(200)).max(5),
  steps: z.array(PlanStepSchema).min(1).max(8),
  contextUsed: z.array(z.string().min(1).max(120)),
  safetyNote: z.string().min(1).max(300),
});
export type AssistancePlanOutput = z.infer<typeof AssistancePlanOutputSchema>;

export const CreateAssistanceRequestInputSchema = z.object({
  familyId: z.string().min(1),
  requesterProfileId: z.string().min(1),
  category: RequestCategorySchema.optional(),
  originalMessage: z.string().trim().min(3).max(2000),
});
export type CreateAssistanceRequestInput = z.infer<
  typeof CreateAssistanceRequestInputSchema
>;

export const GrantConsentInputSchema = z.object({
  granteeUserId: z.string().min(1),
  scope: ConsentScopeSchema,
  purpose: z.string().trim().min(3).max(300),
  expiresAt: z.string().datetime().optional(),
});
export type GrantConsentInput = z.infer<typeof GrantConsentInputSchema>;

export const ApprovePlanInputSchema = z.object({
  approvedActionSummary: z.string().trim().min(3).max(300).optional(),
  selectedProviderId: z.string().min(1).optional(),
  preferredTimeWindow: z.string().trim().max(120).optional(),
  needsTransport: z.boolean().optional(),
  shareSummaryWithProvider: z.boolean().optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  autoMatchNearest: z.boolean().optional(),
});
export type ApprovePlanInput = z.infer<typeof ApprovePlanInputSchema>;

export const RejectPlanInputSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
export type RejectPlanInput = z.infer<typeof RejectPlanInputSchema>;

export const ReassignTaskInputSchema = z.object({
  assigneeUserId: z.string().min(1),
  reason: z.string().trim().max(240).optional(),
});
export type ReassignTaskInput = z.infer<typeof ReassignTaskInputSchema>;

export const UpdateMemberProfileInputSchema = z.object({
  preferredContactMethod: z.string().trim().min(2).max(160).optional(),
  preferredClinicLabel: z.string().trim().max(160).nullable().optional(),
  accessibilityNeeds: z.string().trim().max(240).nullable().optional(),
  preferredTimeWindow: z.string().trim().max(120).nullable().optional(),
  assistanceNotes: z.string().trim().max(500).nullable().optional(),
});
export type UpdateMemberProfileInput = z.infer<
  typeof UpdateMemberProfileInputSchema
>;

export const CancelRequestInputSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
export type CancelRequestInput = z.infer<typeof CancelRequestInputSchema>;

export const UnderstandRequestInputSchema = z.object({
  clarificationNote: z.string().trim().min(2).max(400).optional(),
});
export type UnderstandRequestInput = z.infer<
  typeof UnderstandRequestInputSchema
>;

export const CreateRequestCommentInputSchema = z.object({
  body: z.string().trim().min(1).max(500),
});
export type CreateRequestCommentInput = z.infer<
  typeof CreateRequestCommentInputSchema
>;

export const CreateRoutineCheckInInputSchema = z.object({
  label: z.string().trim().min(2).max(120),
  status: z.enum(["COMPLETED", "SKIPPED", "NEEDS_FOLLOW_UP"]).default("COMPLETED"),
  note: z.string().trim().max(300).optional(),
});
export type CreateRoutineCheckInInput = z.infer<
  typeof CreateRoutineCheckInInputSchema
>;

export const JoinFamilyInputSchema = z.object({
  inviteCode: z.string().trim().min(4).max(24),
});
export type JoinFamilyInput = z.infer<typeof JoinFamilyInputSchema>;

export const UpdateMemberRoleInputSchema = z.object({
  role: FamilyRoleSchema,
});
export type UpdateMemberRoleInput = z.infer<
  typeof UpdateMemberRoleInputSchema
>;

export const ProviderRespondInputSchema = z.object({
  decision: z.enum(["ACCEPTED", "DECLINED"]),
  reason: z.string().trim().max(240).optional(),
});
export type ProviderRespondInput = z.infer<
  typeof ProviderRespondInputSchema
>;

export const DispatchProviderInputSchema = z.object({
  providerId: z.string().min(1),
  preferredTimeWindow: z.string().trim().max(120).optional(),
  needsTransport: z.boolean().optional(),
  channel: z.enum(["IN_APP", "SMS", "WHATSAPP"]).default("IN_APP"),
});
export type DispatchProviderInput = z.infer<
  typeof DispatchProviderInputSchema
>;

export const UpdateProviderContactSchema = z.object({
  phoneLabel: z.string().trim().min(5).max(40),
  addressLabel: z.string().trim().min(3).max(200).optional(),
  serviceArea: z.string().trim().max(120).optional(),
  operatingHours: z.string().trim().max(120).optional(),
  hourlyRateLabel: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(400).optional(),
  isAvailable: z.boolean().optional(),
});
export type UpdateProviderContactInput = z.infer<
  typeof UpdateProviderContactSchema
>;

export const UserSignupInputSchema = z.object({
  displayName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100),
  familyName: z.string().trim().min(2).max(100).optional(),
  relationshipLabel: z.string().trim().max(80).optional(),
  preferredContactMethod: z.string().trim().max(80).optional(),
});

export const LoginInputSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const CreateFamilyInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  relationshipLabel: z.string().trim().max(80).optional(),
});

export const ProviderSignupInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100),
  phoneLabel: z.string().trim().min(5).max(40),
  category: RequestCategorySchema,
  serviceTag: z.string().trim().min(2).max(60),
  addressLabel: z.string().trim().min(3).max(200),
  serviceArea: z.string().trim().max(120).optional(),
  operatingHours: z.string().trim().max(120).optional(),
  hourlyRateLabel: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(400).optional(),
  isAvailable: z.boolean().optional(),
});

export const SimulateEmergencyInputSchema = z.object({
  familyId: z.string().min(1),
  requesterProfileId: z.string().min(1),
  situationSummary: z.string().trim().min(3).max(500),
  confirmedContactShare: z.boolean(),
  includeLocationIfConsented: z.boolean().default(false),
});
export type SimulateEmergencyInput = z.infer<
  typeof SimulateEmergencyInputSchema
>;

