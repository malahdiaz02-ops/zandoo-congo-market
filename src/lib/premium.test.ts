import { describe, expect, it } from "vitest";

import { formatCDF } from "./format";
import {
  ADMIN_WHATSAPP,
  ORDER_STATUS,
  PREMIUM_PRICE_CDF,
  TRIAL_DAYS,
  adminWhatsappLink,
  daysLeft,
  sellerPlan,
} from "./premium";

const now = new Date("2026-11-23T08:00:00Z");
const inDays = (d: number) => new Date(now.getTime() + d * 86_400_000).toISOString();

describe("Premium offer", () => {
  it("costs 22 000 CDF per month", () => {
    expect(PREMIUM_PRICE_CDF).toBe(22000);
    expect(formatCDF(PREMIUM_PRICE_CDF)).toBe("22\u00a0000\u00a0CDF");
  });

  it("gives new sellers a 30-day free trial", () => {
    expect(TRIAL_DAYS).toBe(30);
    expect(sellerPlan({ trial_ends_at: inDays(30), premium_until: null }, now)).toEqual({
      kind: "trial",
      daysLeft: 30,
    });
  });

  it("ends the trial after 30 days", () => {
    expect(sellerPlan({ trial_ends_at: inDays(-1), premium_until: null }, now)).toEqual({
      kind: "expired",
    });
    expect(daysLeft(inDays(-5), now)).toBe(0);
  });

  it("shows Premium while the admin-activated period runs", () => {
    expect(sellerPlan({ trial_ends_at: inDays(-3), premium_until: inDays(30) }, now)).toEqual({
      kind: "premium",
      daysLeft: 30,
    });
  });
});

describe("Orders", () => {
  it("go En attente -> Confirmée -> Livrée", () => {
    expect(ORDER_STATUS.en_attente.next).toBe("confirmee");
    expect(ORDER_STATUS.confirmee.next).toBe("livree");
    expect(ORDER_STATUS.livree.next).toBeNull();
  });
});

describe("Parler à l'Admin", () => {
  it("opens WhatsApp on the admin number", () => {
    expect(ADMIN_WHATSAPP).toBe("+243817689688");
    expect(adminWhatsappLink("Mama Pagnes")).toMatch(/^https:\/\/wa\.me\/243817689688\?text=/);
  });
});
