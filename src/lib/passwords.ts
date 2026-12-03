export const WEAK_PASSWORD_MESSAGE =
  "Ce mot de passe est trop faible, choisissez un autre mot de passe plus sécurisé. Minimum 8 caractères, avec lettre + chiffre.";

export const LEAKED_PASSWORD_MESSAGE =
  "Ce mot de passe est trop faible, choisissez un autre mot de passe plus sécurisé.";

/** New passwords need at least 8 characters, one letter and one digit. */
export function isStrongPassword(password: string): boolean {
  return password.length >= 8 && /[A-Za-z]/.test(password) && /[0-9]/.test(password);
}

/** Supabase marks passwords found in public leaks with the `pwned` reason. */
export function leakedPasswordMessage(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const candidate = error as { code?: unknown; reasons?: unknown };
  return candidate.code === "weak_password" &&
    Array.isArray(candidate.reasons) &&
    candidate.reasons.includes("pwned")
    ? LEAKED_PASSWORD_MESSAGE
    : null;
}

/** Shared validation for recovery and signed-in password changes. */
export function passwordError(password: string, confirmation: string): string | null {
  if (!isStrongPassword(password)) return WEAK_PASSWORD_MESSAGE;
  if (password.length > 72) return "Le mot de passe doit contenir au maximum 72 caractères.";
  if (password !== confirmation) return "Les deux mots de passe ne sont pas identiques.";
  return null;
}

export function isRecoveryHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, "")).get("type") === "recovery";
}
