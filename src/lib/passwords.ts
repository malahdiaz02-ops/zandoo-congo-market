/** Shared validation for recovery and signed-in password changes. */
export function passwordError(password: string, confirmation: string): string | null {
  if (password.length < 8 || password.length > 72) return "Le mot de passe doit contenir entre 8 et 72 caractères.";
  if (password !== confirmation) return "Les deux mots de passe ne sont pas identiques.";
  return null;
}

export function isRecoveryHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, "")).get("type") === "recovery";
}
