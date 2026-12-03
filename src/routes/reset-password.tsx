import { useEffect, useState, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { leakedPasswordMessage, passwordError } from "@/lib/passwords";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Nouveau mot de passe — Zandoo" },
      { name: "description", content: "Créez un nouveau mot de passe pour votre compte Zandoo." },
      { property: "og:title", content: "Nouveau mot de passe — Zandoo" },
      { property: "og:description", content: "Réinitialisez votre mot de passe Zandoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { recoverySession, ready, signOut } = useAuth();
  const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    async function check() {
      if (!recoverySession) {
        setStatus("invalid");
        return;
      }
      const { data, error } = await supabase.auth.getUser();
      if (!cancelled) setStatus(!error && data.user ? "ready" : "invalid");
    }
    void check();
    return () => { cancelled = true; };
  }, [ready, recoverySession]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status !== "ready" || !recoverySession || saving) return;
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    const confirm = String(f.get("confirm") ?? "");
    const validation = passwordError(password, confirm);
    if (validation) return void toast.error(validation);
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);
    if (error) {
      return void toast.error(
        leakedPasswordMessage(error) ??
          "Impossible de changer le mot de passe. Choisissez-en un plus solide ou redemandez un lien.",
      );
    }
    toast.success("Mot de passe modifié avec succès");
    await signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <KeyRound className="mb-3 size-8 text-primary" aria-hidden="true" />
        <h1 className="text-2xl font-extrabold">Nouveau mot de passe</h1>
        {status === "checking" && (
          <p className="mt-4 flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Vérification du lien…
          </p>
        )}
        {status === "invalid" && (
          <div className="mt-4 space-y-4">
            <p className="text-muted-foreground">
              Ce lien n'est plus valable. Redemandez un lien depuis « Mot de passe oublié ? ».
            </p>
            <Button asChild className="w-full">
              <Link to="/auth" search={{ redirect: undefined }}>Retour à la connexion</Link>
            </Button>
          </div>
        )}
        {status === "ready" && (
          <form onSubmit={onSubmit} className="mt-4 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="rp-password">Nouveau mot de passe (8 caractères min., lettre + chiffre)</Label>
              <Input id="rp-password" name="password" type="password" autoComplete="new-password" className="h-11 text-base" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rp-confirm">Confirmer</Label>
              <Input id="rp-confirm" name="confirm" type="password" autoComplete="new-password" className="h-11 text-base" />
            </div>
            <Button type="submit" className="h-11 w-full text-base" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />} Enregistrer le nouveau mot de passe
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
