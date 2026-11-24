import { normalizePhone } from "@/lib/format";

/** Monthly Premium price, in CDF. */
export const PREMIUM_PRICE_CDF = 22_000;
/** Length of the free trial a new seller gets after approval. */
export const TRIAL_DAYS = 30;
/** Number shown on the "Parler à l'Admin" button. */
export const ADMIN_WHATSAPP = "+243817689688";

const DAY_MS = 86_400_000;

/** Whole days left until `until` (rounded up), never negative. */
export function daysLeft(until: string | null | undefined, now: Date = new Date()): number {
  if (!until) return 0;
  const ms = new Date(until).getTime() - now.getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / DAY_MS);
}

export function isPremium(
  premiumUntil: string | null | undefined,
  now: Date = new Date(),
): boolean {
  return daysLeft(premiumUntil, now) > 0;
}

export type SellerPlan =
  { kind: "premium"; daysLeft: number } | { kind: "trial"; daysLeft: number } | { kind: "expired" };

/** Premium wins over the trial; once both are over the trial is "expired". */
export function sellerPlan(
  store: { premium_until: string | null; trial_ends_at: string | null },
  now: Date = new Date(),
): SellerPlan {
  const premium = daysLeft(store.premium_until, now);
  if (premium > 0) return { kind: "premium", daysLeft: premium };
  const trial = daysLeft(store.trial_ends_at, now);
  if (trial > 0) return { kind: "trial", daysLeft: trial };
  return { kind: "expired" };
}

export function adminWhatsappLink(storeName?: string): string {
  const number = normalizePhone(ADMIN_WHATSAPP) ?? "";
  const shop = storeName ? ` pour ma boutique « ${storeName} »` : "";
  const message = `Bonjour Admin Zandoo, je souhaite devenir Premium (22 000 CDF / mois)${shop}. Pouvez-vous m'envoyer le numéro Mobile Money pour payer ?`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export type OrderStatus = "en_attente" | "confirmee" | "livree";

export const ORDER_STATUS: Record<
  OrderStatus,
  { label: string; next: OrderStatus | null; action: string | null }
> = {
  en_attente: { label: "En attente", next: "confirmee", action: "Confirmer" },
  confirmee: { label: "Confirmée", next: "livree", action: "Marquer livrée" },
  livree: { label: "Livrée", next: null, action: null },
};

export function orderStatus(value: string): OrderStatus {
  return value === "confirmee" || value === "livree" ? value : "en_attente";
}
