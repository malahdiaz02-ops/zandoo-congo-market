import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Check, Loader2, Pause, Phone, Play, Star, X } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContactsList, OrdersList } from "@/components/zandoo/activity";
import { PremiumBadge } from "@/components/zandoo/premium-badge";
import { supabase } from "@/integrations/supabase/client";
import { daysLeft } from "@/lib/premium";

const pendingQuery = queryOptions({
  queryKey: ["admin-pending"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("seller_applications")
      .select("id, identity_name, phone, store_name, store_description, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return data;
  },
});

const storesQuery = queryOptions({
  queryKey: ["admin-stores"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("stores")
      .select(
        "id, name, description, whatsapp, is_active, created_at, trial_ends_at, premium_until, products(count)",
      )
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data.map((s) => ({ ...s, productCount: s.products[0]?.count ?? 0 }));
  },
});

const activityQuery = queryOptions({
  queryKey: ["admin-activity"],
  queryFn: async () => {
    const [contacts, orders] = await Promise.all([
      supabase
        .from("contacts")
        .select("id, product_name, client_id, client_name, created_at, stores(name)")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("orders")
        .select(
          "id, product_name, quantity, unit_price, total, client_name, client_phone, status, created_at, stores(name)",
        )
        .order("created_at", { ascending: false })
        .limit(200),
    ]);
    if (contacts.error) throw contacts.error;
    if (orders.error) throw orders.error;
    return {
      contacts: contacts.data.map((c) => ({ ...c, storeName: c.stores?.name ?? null })),
      orders: orders.data.map((o) => ({ ...o, storeName: o.stores?.name ?? null })),
    };
  },
});

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data } = await supabase.rpc("is_admin");
    if (!data) throw redirect({ to: "/" });
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(pendingQuery),
      context.queryClient.ensureQueryData(storesQuery),
      context.queryClient.ensureQueryData(activityQuery),
    ]),
  head: () => ({
    meta: [
      { title: "Administration — Zandoo" },
      { name: "description", content: "Validation des vendeurs et gestion des boutiques Zandoo." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Administration — Zandoo" },
      { property: "og:description", content: "Espace réservé à l'administration Zandoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
  errorComponent: AdminError,
});

function AdminError() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md p-8 text-center">
      <p className="mb-4">Impossible de charger l'administration.</p>
      <Button onClick={() => void router.invalidate()}>Réessayer</Button>
    </div>
  );
}

const day = (d: string | null) => (d ? format(new Date(d), "d MMM yyyy", { locale: fr }) : "");

function AdminPage() {
  const { data: pending } = useSuspenseQuery(pendingQuery);
  const { data: stores } = useSuspenseQuery(storesQuery);
  const { data: activity } = useSuspenseQuery(activityQuery);
  const queryClient = useQueryClient();

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="mb-1 text-2xl font-extrabold sm:text-3xl">Administration</h1>
      <p className="mb-5 text-sm text-muted-foreground">
        Validez les vendeurs et gérez les boutiques.
      </p>
      <Tabs defaultValue="pending">
        <TabsList className="mb-4 grid h-auto w-full grid-cols-3 sm:w-auto">
          <TabsTrigger value="pending">
            Demandes
            {pending.length > 0 && (
              <span className="ml-1.5 rounded-full bg-accent px-1.5 text-xs font-bold text-accent-foreground">
                {pending.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="stores">Boutiques ({stores.length})</TabsTrigger>
          <TabsTrigger value="activity" className="whitespace-normal leading-tight">
            Contacts / Commandes
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pending" className="space-y-3">
          {pending.length === 0 ? (
            <Empty text="Aucune demande en attente." />
          ) : (
            pending.map((app) => <ApplicationRow key={app.id} app={app} />)
          )}
        </TabsContent>
        <TabsContent value="stores" className="space-y-3">
          {stores.length === 0 ? (
            <Empty text="Aucune boutique pour l'instant." />
          ) : (
            stores.map((s) => <StoreRow key={s.id} store={s} />)
          )}
        </TabsContent>
        <TabsContent value="activity">
          <Tabs defaultValue="orders">
            <TabsList className="mb-3 grid w-full grid-cols-2">
              <TabsTrigger value="orders">Commandes ({activity.orders.length})</TabsTrigger>
              <TabsTrigger value="contacts">Contacts ({activity.contacts.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="orders">
              <OrdersList
                orders={activity.orders}
                canAdvance
                onChanged={() => queryClient.invalidateQueries({ queryKey: ["admin-activity"] })}
              />
            </TabsContent>
            <TabsContent value="contacts">
              <ContactsList contacts={activity.contacts} />
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
      {text}
    </p>
  );
}

function useRefreshAdmin() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-pending"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-stores"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-activity"] }),
      queryClient.invalidateQueries({ queryKey: ["published-products"] }),
    ]);
  };
}

function ApplicationRow({
  app,
}: {
  app: {
    id: string;
    identity_name: string;
    phone: string;
    store_name: string;
    store_description: string | null;
    created_at: string | null;
  };
}) {
  const refresh = useRefreshAdmin();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);

  async function approve() {
    setBusy("approve");
    const { error } = await supabase.rpc("approve_seller_application", { _application_id: app.id });
    setBusy(null);
    if (error) return void toast.error(error.message || "Approbation impossible.");
    toast.success(`${app.store_name} est approuvée. La boutique est active.`);
    await refresh();
  }

  async function reject() {
    setBusy("reject");
    const { error } = await supabase.rpc("reject_seller_application", { _application_id: app.id });
    setBusy(null);
    if (error) return void toast.error(error.message || "Refus impossible.");
    toast.success(`Demande de ${app.store_name} refusée.`);
    await refresh();
  }

  return (
    <article className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">{app.store_name}</h2>
          <p className="text-sm text-muted-foreground">
            {app.identity_name} · reçue le {day(app.created_at)}
          </p>
        </div>
        <a
          href={`tel:${app.phone}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary"
        >
          <Phone className="size-4" aria-hidden="true" /> {app.phone}
        </a>
      </div>
      {app.store_description && <p className="mt-2 text-sm">{app.store_description}</p>}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex">
        <Button
          onClick={() => void approve()}
          disabled={!!busy}
          className="bg-success text-success-foreground hover:bg-success/90"
        >
          {busy === "approve" ? <Loader2 className="animate-spin" /> : <Check />} Approuver
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="outline"
              className="border-destructive/40 text-destructive"
              disabled={!!busy}
            >
              {busy === "reject" ? <Loader2 className="animate-spin" /> : <X />} Refuser
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Refuser {app.store_name} ?</AlertDialogTitle>
              <AlertDialogDescription>
                La personne verra que sa demande est refusée et pourra en refaire une.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={() => void reject()}>Refuser</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </article>
  );
}

function StoreRow({
  store,
}: {
  store: {
    id: string;
    name: string;
    description: string | null;
    whatsapp: string | null;
    is_active: boolean | null;
    created_at: string | null;
    trial_ends_at: string | null;
    premium_until: string | null;
    productCount: number;
  };
}) {
  const refresh = useRefreshAdmin();
  const [busy, setBusy] = useState(false);
  const [premiumBusy, setPremiumBusy] = useState(false);
  const active = !!store.is_active;
  const premiumDays = daysLeft(store.premium_until);
  const trialDays = daysLeft(store.trial_ends_at);

  async function activatePremium() {
    setPremiumBusy(true);
    const { error } = await supabase.rpc("activate_premium", { _store_id: store.id });
    setPremiumBusy(false);
    if (error) return void toast.error(error.message || "Activation impossible.");
    toast.success(`${store.name} est Premium pour 30 jours.`);
    await refresh();
  }

  async function setActive(next: boolean) {
    setBusy(true);
    const { error } = await supabase.from("stores").update({ is_active: next }).eq("id", store.id);
    setBusy(false);
    if (error) return void toast.error("Modification impossible.");
    toast.success(next ? `${store.name} est réactivée.` : `${store.name} est suspendue.`);
    await refresh();
  }

  return (
    <article className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="truncate text-lg font-bold">{store.name}</h2>
          <span
            className={
              active
                ? "rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success"
                : "rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive"
            }
          >
            {active ? "Active" : "Suspendue"}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {store.productCount} produit{store.productCount > 1 ? "s" : ""} ·{" "}
          {store.whatsapp ?? "pas de numéro"} · depuis le {day(store.created_at)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Statut :</span>
          {premiumDays > 0 ? (
            <>
              <PremiumBadge />
              <span>
                {premiumDays} jour{premiumDays > 1 ? "s" : ""} de Premium restant
                {premiumDays > 1 ? "s" : ""}
              </span>
            </>
          ) : (
            <>
              <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-bold text-secondary-foreground">
                Gratuit
              </span>
              <span className={trialDays > 0 ? "" : "font-medium text-destructive"}>
                {trialDays > 0
                  ? `Essai : ${trialDays} jour${trialDays > 1 ? "s" : ""} restant${trialDays > 1 ? "s" : ""}`
                  : "Essai terminé"}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="accent" disabled={premiumBusy}>
              {premiumBusy ? <Loader2 className="animate-spin" /> : <Star />}{" "}
              {premiumDays > 0 ? "Prolonger Premium" : "Activer Premium"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Activer Premium pour {store.name} ?</AlertDialogTitle>
              <AlertDialogDescription>
                À faire après réception du paiement de 22 000 CDF. La boutique sera Premium pendant
                30 jours
                {premiumDays > 0 ? " de plus" : ""}, en premier sur l'accueil avec le badge doré.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Annuler</AlertDialogCancel>
              <AlertDialogAction onClick={() => void activatePremium()}>
                Activer Premium
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        {active ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                className="border-destructive/40 text-destructive"
                disabled={busy}
              >
                <Pause /> Suspendre
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Suspendre {store.name} ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Ses produits ne seront plus visibles et le vendeur ne pourra plus publier jusqu'à
                  la réactivation.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={() => void setActive(false)}>
                  Suspendre
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <Button onClick={() => void setActive(true)} disabled={busy}>
            <Play /> Réactiver
          </Button>
        )}
      </div>
    </article>
  );
}
