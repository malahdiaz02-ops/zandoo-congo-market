import { Crown, Eye, MessageCircle, Star, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PremiumBadge } from "@/components/zandoo/premium-badge";
import { adminWhatsappLink, sellerPlan } from "@/lib/premium";
import { cn } from "@/lib/utils";

const PERKS = [
  { icon: TrendingUp, text: "Boutique en premier sur l'accueil" },
  { icon: Star, text: "Badge doré « Vendeur Premium »" },
  { icon: Eye, text: "Plus de visibilité" },
];

function TalkToAdmin({ storeName, className }: { storeName: string; className?: string }) {
  return (
    <Button asChild variant="whatsapp" size="lg" className={cn("w-full", className)}>
      <a href={adminWhatsappLink(storeName)} target="_blank" rel="noopener noreferrer">
        <MessageCircle /> Parler à l'Admin
      </a>
    </Button>
  );
}

export function PremiumPanel({
  store,
}: {
  store: { name: string; trial_ends_at: string | null; premium_until: string | null };
}) {
  const plan = sellerPlan(store);

  return (
    <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      <div
        className={cn(
          "flex items-start gap-3 p-4",
          plan.kind === "premium"
            ? "bg-premium/20"
            : plan.kind === "expired"
              ? "bg-destructive/10"
              : "bg-secondary",
        )}
      >
        <Crown
          className={cn(
            "mt-0.5 size-6 shrink-0",
            plan.kind === "premium" ? "text-premium-foreground" : "text-primary",
          )}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold">Statut :</h2>
            {plan.kind === "premium" ? (
              <PremiumBadge label="Vendeur Premium" />
            ) : (
              <span className="rounded-md bg-card px-2 py-0.5 text-xs font-bold">Gratuit</span>
            )}
          </div>
          {plan.kind === "premium" && (
            <p className="text-sm">
              Premium actif :{" "}
              <strong>
                {plan.daysLeft} jour{plan.daysLeft > 1 ? "s" : ""} restant
                {plan.daysLeft > 1 ? "s" : ""}
              </strong>
              . Votre boutique apparaît en premier sur l'accueil.
            </p>
          )}
          {plan.kind === "trial" && (
            <p className="text-sm">
              Essai gratuit :{" "}
              <strong className="text-primary">
                {plan.daysLeft} jour{plan.daysLeft > 1 ? "s" : ""} restant
                {plan.daysLeft > 1 ? "s" : ""}
              </strong>
            </p>
          )}
          {plan.kind === "expired" && (
            <p className="text-sm font-medium">
              Votre essai gratuit est terminé. Passez Premium à 22 000 CDF / mois pour continuer à
              vendre et avoir plus de clients.
            </p>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4">
        <ul className="grid gap-2 sm:grid-cols-3">
          {PERKS.map((p) => (
            <li
              key={p.text}
              className="flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm font-medium"
            >
              <p.icon className="size-4 shrink-0 text-premium-foreground" aria-hidden="true" />
              {p.text}
            </li>
          ))}
        </ul>

        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="accent"
              className="h-14 w-full rounded-xl text-base font-extrabold shadow-md"
            >
              ⭐ Devenir Premium - 22 000 CDF / mois
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle>⭐ Devenir Premium</DialogTitle>
              <DialogDescription className="text-base text-foreground">
                Pour devenir Premium, contactez l'Admin pour payer par Mobile Money, Orange Money,
                M-Pesa ou Airtel Money. L'Admin activera votre compte après paiement.
              </DialogDescription>
            </DialogHeader>
            <ul className="space-y-1.5 text-sm">
              {PERKS.map((p) => (
                <li key={p.text} className="flex items-center gap-2">
                  <p.icon className="size-4 text-premium-foreground" aria-hidden="true" /> {p.text}
                </li>
              ))}
            </ul>
            <TalkToAdmin storeName={store.name} />
          </DialogContent>
        </Dialog>

        <TalkToAdmin storeName={store.name} className="h-11" />
        <p className="text-center text-xs text-muted-foreground">
          Demandez à l'Admin le numéro Mobile Money pour payer votre abonnement.
        </p>
      </div>
    </section>
  );
}
