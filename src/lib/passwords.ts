export const LEAKED_PASSWORD_MESSAGE =
  "Ce mot de passe est trop faible, choisissez un autre mot de passe plus sécurisé.";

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
  if (password.length < 8 || password.length > 72) return "Le mot de passe doit contenir entre 8 et 72 caractères.";
  if (password !== confirmation) return "Les deux mots de passe ne sont pas identiques.";
  return null;
}

export function isRecoveryHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, "")).get("type") === "recovery";
}
