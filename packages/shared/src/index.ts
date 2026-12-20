export {
  createOlaMapHtml,
  geocodeLocationText,
  isLegacyDelhiFallback,
  type GeocodedLocation,
  type MapPlace,
  type OlaMapOptions,
} from "./ola-map.js";

const DISPLAY_LABEL_MAP: Record<string, string> = {
  BASIC_PROFILE: "Basic profile",
  ASSISTANCE_NOTES: "Assistance notes",
  CONTACT_COORDINATION: "Contact coordination",
  LOCATION_SHARE: "Location sharing",
  PROVIDER_SUMMARY_SHARE: "Provider summary sharing",
  MEDICAL_VISIT_COORDINATION: "Clinic visit",
  TRANSPORT_ASSISTANCE: "Transport",
  HOUSEHOLD_HELP: "Household help",
  GENERAL_ASSISTANCE: "General assistance",
  URGENT_CONCERN: "Urgent concern",
  URGENT_REVIEW: "Urgent review",
  ROUTINE: "Routine",
  SOON: "Soon",
  PENDING_ACCEPTANCE: "Awaiting provider",
  PLAN_READY: "Plan ready",
  NEEDS_REVIEW: "Needs review",
  IN_PROGRESS: "In progress",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  PENDING: "Pending",
};

export function formatDisplayLabel(value?: string | null): string {
  if (!value) return "";
  if (DISPLAY_LABEL_MAP[value]) return DISPLAY_LABEL_MAP[value];
  return value
    .replace(/[._-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const DEMO_USERS = {
  MEERA: "user_meera",
  AARAV: "user_aarav",
  PRIYA: "user_priya",
  ROHAN: "user_rohan",
} as const;

export const DEMO_FAMILY_ID = "fam_sharma";

export const CONSENT_SCOPE_DEFINITIONS = [
  {
    scope: "ASSISTANCE_NOTES",
    purpose:
      "Allow coordinator and planner to read scheduling and accessibility preferences.",
  },
  {
    scope: "CONTACT_COORDINATION",
    purpose:
      "Allow DailyHelpz to notify the family coordinator after approval.",
  },
  {
    scope: "LOCATION_SHARE",
    purpose:
      "Share approximate pickup neighborhood during an approved transport or urgent simulation.",
  },
  {
    scope: "PROVIDER_SUMMARY_SHARE",
    purpose:
      "Share approved non-medical scheduling and accessibility preferences with a selected demo provider.",
  },
] as const;

export const DEMO_MEMBER_FILTERS = [
  { label: "All family members", shortLabel: "All", value: "" },
  { label: "Meera Sharma", shortLabel: "Meera", value: DEMO_USERS.MEERA },
  { label: "Aarav Sharma", shortLabel: "Aarav", value: DEMO_USERS.AARAV },
  { label: "Priya Nair", shortLabel: "Priya", value: DEMO_USERS.PRIYA },
  { label: "Rohan Sharma", shortLabel: "Rohan", value: DEMO_USERS.ROHAN },
] as const;

