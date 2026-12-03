import { describe, expect, it } from "vitest";
import { LEAKED_PASSWORD_MESSAGE, isRecoveryHash, leakedPasswordMessage, passwordError } from "./passwords";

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
  it("rejects mismatching confirmation", () => {
    expect(passwordError("test-password", "different-password")).not.toBeNull();
    expect(passwordError("test-password", "test-password")).toBeNull();
  });
  it("rejects short or excessively long passwords", () => {
    expect(passwordError("short", "short")).not.toBeNull();
    expect(passwordError("a".repeat(73), "a".repeat(73))).not.toBeNull();
  });
});

describe("recovery links", () => {
  it("recognizes only recovery links, not ordinary login sessions", () => {
    expect(isRecoveryHash("#type=recovery&access_token=test")).toBe(true);
    expect(isRecoveryHash("#type=signup&access_token=test")).toBe(false);
    expect(isRecoveryHash("")).toBe(false);
  });
});
