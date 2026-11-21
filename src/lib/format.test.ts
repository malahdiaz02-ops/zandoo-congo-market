import { describe, expect, it } from "vitest";

import { formatCDF, normalizePhone, sanitizeSearch, whatsappLink } from "./format";

describe("formatCDF", () => {
  it("shows prices in CDF with thousands separators", () => {
    expect(formatCDF(15000)).toBe("15\u00a0000\u00a0CDF");
    expect(formatCDF(1250000)).toBe("1\u00a0250\u00a0000\u00a0CDF");
  });
});

describe("normalizePhone", () => {
  it("adds the Congo 243 code to local numbers", () => {
    expect(normalizePhone("0812345678")).toBe("243812345678");
    expect(normalizePhone("812345678")).toBe("243812345678");
  });

  it("keeps international numbers", () => {
    expect(normalizePhone("+243 81 234 5678")).toBe("243812345678");
    expect(normalizePhone("00243812345678")).toBe("243812345678");
  });

  it("rejects numbers that are too short", () => {
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("whatsappLink", () => {
  it("opens a WhatsApp chat with the seller's number", () => {
    const link = whatsappLink("0991234567", "Samsung A15");
    expect(link?.startsWith("https://wa.me/243991234567?text=")).toBe(true);
    expect(decodeURIComponent(link ?? "")).toContain("Samsung A15");
  });

  it("returns null when the seller has no number", () => {
    expect(whatsappLink(null, "Pagne")).toBeNull();
  });
});

describe("sanitizeSearch", () => {
  it("strips pattern characters", () => {
    expect(sanitizeSearch("  50% pagne, wax ")).toBe("50 pagne wax");
  });
});
