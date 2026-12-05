import { useState, type ComponentProps, type FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { safeRedirect, useAuth } from "@/lib/auth";
import { isStrongPassword, leakedPasswordMessage, WEAK_PASSWORD_MESSAGE } from "@/lib/passwords";

type AuthSearch = { redirect?: string | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    redirect: typeof search["redirect"] === "string" ? search["redirect"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Connexion ou inscription — Zandoo" },
      { name: "description", content: "Connectez-vous ou créez votre compte Zandoo pour acheter et vendre en RDC." },
      { property: "og:title", content: "Connexion ou inscription — Zandoo" },
      { property: "og:description", content: "Créez votre compte Zandoo gratuitement." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

const loginSchema = z.object({
  email: z.string().trim().email("Adresse email invalide").max(255),
  password: z.string().min(1, "Entrez votre mot de passe"),
});

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Entrez votre nom complet").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9 ]{9,20}$/, "Numéro invalide (ex : 0812345678)"),
  email: z.string().trim().email("Adresse email invalide").max(255),
  password: z
    .string()
    .max(72, "Le mot de passe doit contenir au maximum 72 caractères.")
    .refine(isStrongPassword, WEAK_PASSWORD_MESSAGE),
});

function translateAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login")) return "Email ou mot de passe incorrect.";
  if (m.includes("email not confirmed")) return "Confirmez d'abord votre email (vérifiez votre boîte de réception).";
  if (m.includes("already registered")) return "Un compte existe déjà avec cet email.";
  if (m.includes("password")) return "Mot de passe trop faible. Choisissez-en un plus long.";
  if (m.includes("rate limit")) return "Trop de tentatives. Patientez quelques minutes.";
  return "Une erreur est survenue. Réessayez.";
}

function AuthPage() {
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const { session, ready } = useAuth();
  const [loading, setLoading] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  const goNext = () => navigate({ to: safeRedirect(redirect), replace: true });

  async function onLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = loginSchema.safeParse({ email: form.get("email"), password: form.get("password") });
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Formulaire invalide");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    setLoading(false);
    if (error) return void toast.error(leakedPasswordMessage(error) ?? translateAuthError(error.message));
    toast.success("Bienvenue sur Zandoo !");
    goNext();
  }

  async function onSignup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const parsed = signupSchema.safeParse({
      fullName: form.get("fullName"),
      phone: form.get("phone"),
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Formulaire invalide");
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: parsed.data.fullName, phone: parsed.data.phone },
      },
    });
    setLoading(false);
    if (error) return void toast.error(leakedPasswordMessage(error) ?? translateAuthError(error.message));
    if (!data.session) {
      setConfirmEmail(parsed.data.email);
      return;
    }
    toast.success("Compte créé. Bienvenue sur Zandoo !");
    goNext();
  }

  if (ready && session) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <h1 className="text-2xl font-bold">Vous êtes connecté</h1>
        <p className="mt-2 text-muted-foreground">{session.user.email}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button asChild>
            <Link to="/">Voir les produits</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/vendeur">Espace vendeur</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (confirmEmail) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center">
        <MailCheck className="mx-auto size-12 text-primary" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-bold">Vérifiez votre email</h1>
        <p className="mt-2 text-muted-foreground">
          Nous avons envoyé un lien de confirmation à <strong className="text-foreground">{confirmEmail}</strong>.
          Cliquez dessus pour activer votre compte, puis connectez-vous.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => setConfirmEmail(null)}>
          Retour à la connexion
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="mb-6 text-center">
        <h1 className="text-3xl font-extrabold">Bienvenue</h1>
        <p className="mt-1 text-muted-foreground">Achetez et vendez partout en RDC.</p>
      </div>
      <div className="rounded-2xl border bg-card p-5 shadow-sm">
        <Tabs defaultValue="login">
          <TabsList className="mb-5 grid h-auto w-full grid-cols-2">
            <TabsTrigger value="login" className="min-h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow">Connexion</TabsTrigger>
            <TabsTrigger value="signup" className="min-h-11 data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow">Inscription</TabsTrigger>
          </TabsList>

          <TabsContent value="login">
            <form onSubmit={onLogin} className="space-y-4" noValidate>
              <Field id="login-email" name="email" label="Email" type="email" autoComplete="email" />
              <div className="space-y-1">
                <Field id="login-password" name="password" label="Mot de passe" type="password" autoComplete="current-password" />
                <ForgotPassword />
              </div>
              <Button type="submit" className="h-11 w-full text-base" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />} Se connecter
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="signup">
            <form onSubmit={onSignup} className="space-y-4" noValidate>
              <Field id="su-name" name="fullName" label="Nom complet" autoComplete="name" />
              <Field id="su-phone" name="phone" label="Téléphone" type="tel" autoComplete="tel" placeholder="0812345678" />
              <Field id="su-email" name="email" label="Email" type="email" autoComplete="email" />
              <Field
                id="su-password"
                name="password"
                label="Mot de passe (8 caractères min., lettre + chiffre)"
                type="password"
                autoComplete="new-password"
              />
              <Button type="submit" className="h-11 w-full text-base" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />} Créer mon compte
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Votre compte est créé en tant que client. Vous pourrez ensuite demander à devenir vendeur.
              </p>
            </form>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  ...props
}: { id: string; label: string } & ComponentProps<typeof Input>) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} className="h-11 text-base" required {...props} />
    </div>
  );
}

function ForgotPassword() {
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    e.stopPropagation();
    const parsed = z.string().trim().email("Adresse email invalide").max(255).safeParse(new FormData(e.currentTarget).get("email"));
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Email invalide");
    setSending(true);
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setSending(false);
    if (error && error.message.toLowerCase().includes("rate limit")) {
      return void toast.error("Trop de tentatives. Patientez quelques minutes.");
    }
    if (error) return void toast.error("Impossible d’envoyer le lien pour le moment. Réessayez plus tard.");
    // Same message whether or not the account exists.
    setSent(true);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSent(false); }}>
      <DialogTrigger asChild>
        <Button type="button" variant="link" className="h-auto px-0 py-1 text-sm font-medium text-primary">
          Mot de passe oublié ?
        </Button>
      </DialogTrigger>
      <DialogContent viewportAware className="sm:max-w-md">
        {sent ? (
          <div className="min-h-0 overflow-y-auto space-y-4 text-center">
            <DialogHeader>
              <DialogTitle>Mot de passe oublié</DialogTitle>
              <DialogDescription>Entrez votre email pour recevoir un lien de réinitialisation.</DialogDescription>
            </DialogHeader>
            <MailCheck className="mx-auto size-10 text-primary" aria-hidden="true" />
            <p className="text-sm">
              Si cet email existe, un lien de réinitialisation a été envoyé. Vérifiez votre boîte mail et vos spams.
            </p>
            <Button className="w-full" variant="outline" onClick={() => setOpen(false)}>Fermer</Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-col gap-4" noValidate>
            <div className="min-h-0 overflow-y-auto space-y-4">
              <DialogHeader>
                <DialogTitle>Mot de passe oublié</DialogTitle>
                <DialogDescription>Entrez votre email pour recevoir un lien de réinitialisation.</DialogDescription>
              </DialogHeader>
              <Field id="forgot-email" name="email" label="Email" type="email" autoComplete="email" />
            </div>
            <div className="shrink-0 bg-background">
              <Button type="submit" className="h-11 w-full text-base" disabled={sending}>
                {sending && <Loader2 className="animate-spin" />} Envoyer le lien
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
