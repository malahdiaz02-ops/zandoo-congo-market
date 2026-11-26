import { useState, type FormEvent, type ReactNode } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { HelpCircle, Loader2, LogOut, MessageCircle, ShieldCheck, Store, UserRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { COMMUNES } from "@/lib/communes";
import { adminWhatsappLink } from "@/lib/premium";

const settingsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["settings", userId],
    queryFn: async () => {
      const [profile, store] = await Promise.all([
        supabase.from("profiles").select("full_name, phone").eq("id", userId).maybeSingle(),
        supabase.from("stores").select("id, name, commune").eq("owner_id", userId).maybeSingle(),
      ]);
      if (profile.error) throw profile.error;
      return { profile: profile.data, store: store.data };
    },
  });

export const Route = createFileRoute("/_authenticated/parametres")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Paramètres — Zandoo" },
      { name: "description", content: "Gérez votre compte, votre mot de passe et votre boutique Zandoo." },
      { property: "og:title", content: "Paramètres — Zandoo" },
      { property: "og:description", content: "Votre compte Zandoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function Section({ icon: Icon, title, children }: { icon: typeof Store; title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
        <Icon className="size-5 text-primary" aria-hidden="true" /> {title}
      </h2>
      {children}
    </section>
  );
}

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const { data } = useSuspenseQuery(settingsQuery(user.id));
  const { signOut, isSeller } = useAuth();

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Paramètres</h1>
      <AccountSection userId={user.id} fullName={data.profile?.full_name ?? ""} phone={data.profile?.phone ?? ""} />
      <PasswordSection email={user.email ?? ""} />
      {(isSeller || data.store) && data.store && (
        <StoreSection userId={user.id} storeId={data.store.id} storeName={data.store.name} commune={data.store.commune} />
      )}
      <Section icon={HelpCircle} title="Aide">
        <Button asChild variant="whatsapp" className="h-11 w-full sm:w-auto">
          <a href={adminWhatsappLink()} target="_blank" rel="noopener noreferrer">
            <MessageCircle /> Parler à l'Admin
          </a>
        </Button>
      </Section>
      <Section icon={LogOut} title="Compte">
        <Button variant="outline" className="h-11 w-full border-destructive/40 text-destructive sm:w-auto" onClick={() => void signOut()}>
          <LogOut /> Se déconnecter
        </Button>
      </Section>
    </div>
  );
}

const accountSchema = z.object({
  full_name: z.string().trim().min(2, "Entrez votre nom complet").max(100),
  phone: z.string().trim().regex(/^[+0-9 ]{9,20}$/, "Numéro invalide (ex : 0812345678)"),
});

function AccountSection({ userId, fullName, phone }: { userId: string; fullName: string; phone: string }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const parsed = accountSchema.safeParse({ full_name: f.get("full_name"), phone: f.get("phone") });
    if (!parsed.success) return void toast.error(parsed.error.issues[0]?.message ?? "Formulaire invalide");
    setSaving(true);
    const { error } = await supabase.from("profiles").update(parsed.data).eq("id", userId);
    setSaving(false);
    if (error) return void toast.error("Impossible d'enregistrer. Réessayez.");
    toast.success("Modifications enregistrées");
    await qc.invalidateQueries({ queryKey: ["settings", userId] });
  }

  return (
    <Section icon={UserRound} title="Mon compte">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="set-name">Nom complet</Label>
          <Input id="set-name" name="full_name" defaultValue={fullName} autoComplete="name" className="h-11 text-base" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="set-phone">Numéro WhatsApp / Téléphone</Label>
          <Input id="set-phone" name="phone" type="tel" defaultValue={phone} placeholder="0812345678" autoComplete="tel" className="h-11 text-base" />
        </div>
        <Button type="submit" className="h-11 w-full sm:w-auto" disabled={saving}>
          {saving && <Loader2 className="animate-spin" />} Enregistrer les modifications
        </Button>
      </form>
    </Section>
  );
}

function PasswordSection({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const current = String(f.get("current") ?? "");
    const next = String(f.get("next") ?? "");
    const confirm = String(f.get("confirm") ?? "");
    if (!current) return void toast.error("Entrez votre ancien mot de passe.");
    if (next.length < 8 || next.length > 72) return void toast.error("Le nouveau mot de passe doit avoir au moins 8 caractères.");
    if (next !== confirm) return void toast.error("Les deux nouveaux mots de passe ne sont pas identiques.");
    setSaving(true);
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) {
      setSaving(false);
      return void toast.error("Ancien mot de passe incorrect.");
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    setSaving(false);
    if (error) return void toast.error("Impossible de changer le mot de passe. Choisissez-en un plus solide.");
    toast.success("Mot de passe modifié avec succès");
    form.reset();
    setOpen(false);
  }

  return (
    <Section icon={ShieldCheck} title="Sécurité">
      {!open ? (
        <Button variant="outline" className="h-11 w-full sm:w-auto" onClick={() => setOpen(true)}>
          Changer mon mot de passe
        </Button>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {[
            ["current", "Ancien mot de passe", "current-password"],
            ["next", "Nouveau mot de passe (8 caractères min.)", "new-password"],
            ["confirm", "Confirmer le nouveau mot de passe", "new-password"],
          ].map(([name, label, ac]) => (
            <div key={name} className="space-y-1.5">
              <Label htmlFor={`pw-${name}`}>{label}</Label>
              <Input id={`pw-${name}`} name={name} type="password" autoComplete={ac} className="h-11 text-base" />
            </div>
          ))}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="h-11" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />} Changer mon mot de passe
            </Button>
            <Button type="button" variant="ghost" className="h-11" onClick={() => setOpen(false)}>
              Annuler
            </Button>
          </div>
        </form>
      )}
    </Section>
  );
}

function StoreSection({
  userId,
  storeId,
  storeName,
  commune,
}: {
  userId: string;
  storeId: string;
  storeName: string;
  commune: string | null;
}) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  async function save(next: string) {
    setSaving(true);
    const { error } = await supabase.from("stores").update({ commune: next }).eq("id", storeId);
    setSaving(false);
    if (error) return void toast.error("Impossible d'enregistrer la commune.");
    toast.success(`Commune enregistrée : ${next}`);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["settings", userId] }),
      qc.invalidateQueries({ queryKey: ["seller-overview", userId] }),
      qc.invalidateQueries({ queryKey: ["published-products"] }),
    ]);
  }

  return (
    <Section icon={Store} title="Ma Boutique">
      <p className="mb-3 text-sm text-muted-foreground">
        <strong className="text-foreground">{storeName}</strong> — la commune s'affiche sur vos produits et sert au filtre Commune de l'accueil.
      </p>
      <Label htmlFor="set-commune" className="mb-1.5 block">Commune</Label>
      <Select value={commune ?? ""} onValueChange={(v) => void save(v)} disabled={saving}>
        <SelectTrigger id="set-commune" className="h-11 w-full sm:w-64">
          <SelectValue placeholder="Choisir la commune" />
        </SelectTrigger>
        <SelectContent>
          {COMMUNES.map((c) => (
            <SelectItem key={c} value={c}>{c}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Section>
  );
}
