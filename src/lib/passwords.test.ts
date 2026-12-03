import { describe, expect, it } from "vitest";
import {
  isRecoveryHash,
  isStrongPassword,
  LEAKED_PASSWORD_MESSAGE,
  leakedPasswordMessage,
  passwordError,
  WEAK_PASSWORD_MESSAGE,
} from "./passwords";

describe("leaked password rejection", () => {
  it("shows the requested French message only for a pwned password", () => {
    expect(leakedPasswordMessage({ code: "weak_password", reasons: ["pwned"] })).toBe(
      "Ce mot de passe est trop faible, choisissez un autre mot de passe plus sécurisé.",
    );
    expect(LEAKED_PASSWORD_MESSAGE).toContain("plus sécurisé");
  });

  it("does not confuse other password errors with a leaked password", () => {
    expect(leakedPasswordMessage({ code: "weak_password", reasons: ["length"] })).toBeNull();
    expect(leakedPasswordMessage({ code: "invalid_credentials", reasons: [] })).toBeNull();
    expect(leakedPasswordMessage(null)).toBeNull();
  });
});

describe("password validation", () => {
  it("requires at least 8 characters", () => {
    expect(isStrongPassword("abcd12")).toBe(false);
    expect(passwordError("abcd12", "abcd12")).toBe(WEAK_PASSWORD_MESSAGE);
    expect(isStrongPassword("abcd1234")).toBe(true);
  });

  it("requires at least one letter", () => {
    expect(isStrongPassword("12345678")).toBe(false);
    expect(passwordError("12345678", "12345678")).toBe(WEAK_PASSWORD_MESSAGE);
  });

  it("requires at least one digit", () => {
    expect(isStrongPassword("abcdefgh")).toBe(false);
    expect(passwordError("abcdefgh", "abcdefgh")).toBe(WEAK_PASSWORD_MESSAGE);
  });

  it("accepts a valid password and rejects mismatching confirmation", () => {
    expect(passwordError("test-password1", "test-password1")).toBeNull();
    expect(passwordError("test-password1", "different-password1")).toBe(
      "Les deux mots de passe ne sont pas identiques.",
    );
  });

  it("keeps the existing maximum length", () => {
    const password = `${"a".repeat(72)}1`;
    expect(passwordError(password, password)).toBe("Le mot de passe doit contenir au maximum 72 caractères.");
  });
});

describe("recovery links", () => {
  it("recognizes only recovery links, not ordinary login sessions", () => {
    expect(isRecoveryHash("#type=recovery&access_token=test")).toBe(true);
    expect(isRecoveryHash("#type=signup&access_token=test")).toBe(false);
    expect(isRecoveryHash("")).toBe(false);
  });
});
