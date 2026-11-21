/** Formats an amount in Congolese francs, e.g. 15000 -> "15 000 CDF" (non-breaking spaces). */
export function formatCDF(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return `${sign}${digits}\u00a0CDF`;
}

/**
 * Normalizes a phone number to the international digits WhatsApp expects.
 * Congolese local formats (0812345678 or 812345678) get the 243 country code.
 * Returns null when the number cannot be a valid phone.
 */
export function normalizePhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith("0")) digits = `243${digits.slice(1)}`;
  else if (digits.length === 9 && !digits.startsWith("0")) digits = `243${digits}`;
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/** Builds a wa.me link with a prefilled French message about the product. */
export function whatsappLink(phone: string | null | undefined, productName: string): string | null {
  const number = normalizePhone(phone);
  if (!number) return null;
  const message = `Bonjour, je suis intéressé(e) par « ${productName} » vu sur Zandoo. Est-il disponible ?`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Removes characters that have a special meaning in database search patterns. */
export function sanitizeSearch(term: string): string {
  return term.replace(/[%_,()*\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}
