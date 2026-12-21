import crypto from "node:crypto";

const DEV_AUTH_SECRET = "dailyhelpz-dev-auth-secret-change-in-prod";
const DEV_ENC_SEED = "dailyhelpz-dev-aes256-key-change-in-prod";
const ENC_PREFIX = "enc:v1:";

let warnedMissingAuthSecret = false;

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (process.env.NODE_ENV === "production" && !warnedMissingAuthSecret) {
    warnedMissingAuthSecret = true;
    console.warn(
      "[security] AUTH_SECRET is not set; deriving fallback signing key. Set AUTH_SECRET (>= 16 chars) in production."
    );
  }
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl) {
    return crypto
      .createHash("sha256")
      .update(`${DEV_AUTH_SECRET}:${dbUrl}`)
      .digest("hex");
  }
  return DEV_AUTH_SECRET;
}

function getEncryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, "hex");
    }
    return crypto.createHash("sha256").update(raw).digest();
  }
  const dbUrl = process.env.DATABASE_URL?.trim();
  return crypto
    .createHash("sha256")
    .update(dbUrl ? `${DEV_ENC_SEED}:${dbUrl}` : DEV_ENC_SEED)
    .digest();
}

export interface SessionTokenPayload {
  sub: string;
  role: "FAMILY_USER" | "SERVICE_PROVIDER";
  exp: number;
}

export function signSessionToken(
  sub: string,
  role: "FAMILY_USER" | "SERVICE_PROVIDER",
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const payload: SessionTokenPayload = {
    sub,
    role,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string
): SessionTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(encoded)
    .digest();
  const actual = Buffer.from(sig, "base64url");
  if (expected.length !== actual.length) return null;
  if (!crypto.timingSafeEqual(expected, actual)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionTokenPayload;
    if (
      !parsed.sub ||
      (parsed.role !== "FAMILY_USER" && parsed.role !== "SERVICE_PROVIDER") ||
      typeof parsed.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function encryptField(
  plaintext: string | null | undefined
): string | null | undefined {
  if (plaintext == null || plaintext === "") return plaintext;
  if (plaintext.startsWith(ENC_PREFIX)) return plaintext;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString("base64url")}:${tag.toString(
    "base64url"
  )}:${encrypted.toString("base64url")}`;
}

export function decryptField(
  value: string | null | undefined
): string | null | undefined {
  if (value == null || !value.startsWith(ENC_PREFIX)) return value;
  const rest = value.slice(ENC_PREFIX.length);
  const [ivB64, tagB64, dataB64] = rest.split(":");
  if (!ivB64 || !tagB64 || !dataB64) return value;

  try {
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivB64, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64url")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "[Encrypted data unavailable]";
  }
}

export function signActionLink(
  taskId: string,
  decision: "ACCEPTED" | "DECLINED"
): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(`task-respond:${taskId}:${decision}`)
    .digest("base64url");
}

export function verifyActionLink(
  taskId: string,
  decision: "ACCEPTED" | "DECLINED",
  signature: string
): boolean {
  if (!signature) return false;
  const expected = crypto
    .createHmac("sha256", getAuthSecret())
    .update(`task-respond:${taskId}:${decision}`)
    .digest();
  const actual = Buffer.from(signature, "base64url");
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

