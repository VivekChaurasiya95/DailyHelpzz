import { describe, expect, it } from "vitest";
import {
  decryptField,
  encryptField,
  signSessionToken,
  verifySessionToken,
} from "./crypto.js";

describe("crypto utilities", () => {
  it("signs and verifies HMAC-SHA256 session tokens and rejects tampering", () => {
    const token = signSessionToken("user_123", "FAMILY_USER");

    const verified = verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.sub).toBe("user_123");
    expect(verified?.role).toBe("FAMILY_USER");

    const parts = token.split(".");
    const tampered = `${parts[0]}.${parts[1].slice(0, -2)}xx`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("encrypts and decrypts sensitive fields with AES-256-GCM", () => {
    const plain = "Needs wheelchair access and morning blood pressure check.";
    const encrypted = encryptField(plain);
    expect(encrypted).toMatch(/^enc:v1:/);
    expect(encrypted).not.toContain("wheelchair");
    expect(decryptField(encrypted)).toBe(plain);
  });

  it("preserves backward compatibility for legacy plaintext values", () => {
    expect(decryptField("Legacy plaintext note")).toBe(
      "Legacy plaintext note"
    );
    expect(decryptField(null)).toBeNull();
    expect(encryptField(null)).toBeNull();
  });
});

