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
} as const;

export const DEMO_FAMILY_ID = "fam_sharma";

