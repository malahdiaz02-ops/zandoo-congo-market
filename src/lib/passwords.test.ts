import { describe, expect, it } from "vitest";
import { isRecoveryHash, passwordError } from "./passwords";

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
