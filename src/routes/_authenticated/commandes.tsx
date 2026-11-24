import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { ShoppingBag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { OrderStatusBadge, dateTime } from "@/components/zandoo/activity";
import { supabase } from "@/integrations/supabase/client";
import { formatCDF } from "@/lib/format";

const myOrdersQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-orders", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("id, product_name, quantity, total, status, created_at, stores(name, whatsapp)")
        .eq("client_id", userId)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data;
    },
  });

export const Route = createFileRoute("/_authenticated/commandes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myOrdersQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Mes commandes — Zandoo" },
      {
        name: "description",
        content: "Suivez vos commandes Zandoo : en attente, confirmées ou livrées.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Mes commandes — Zandoo" },
      {
        property: "og:description",
        content: "Le suivi de vos commandes sur la marketplace Zandoo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyOrdersPage,
  errorComponent: MyOrdersError,
});

function MyOrdersError() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md p-8 text-center">
      <p className="mb-4">Impossible de charger vos commandes.</p>
      <Button onClick={() => void router.invalidate()}>Réessayer</Button>
    </div>
  );
}

function MyOrdersPage() {
  const { user } = Route.useRouteContext();
  const { data: orders } = useSuspenseQuery(myOrdersQuery(user.id));

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="mb-1 text-2xl font-extrabold sm:text-3xl">Mes commandes</h1>
      <p className="mb-5 text-sm text-muted-foreground">En attente → Confirmée → Livrée</p>
      {orders.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
          <ShoppingBag className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="font-display text-lg font-bold">Aucune commande pour l'instant</p>
          <Button asChild>
            <Link to="/">Voir les produits</Link>
          </Button>
        </div>
      ) : (
        <ul className="space-y-2">
          {orders.map((o) => (
            <li key={o.id} className="rounded-xl border bg-card p-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-2 font-medium leading-snug">
                  {o.quantity} × {o.product_name}
                </p>
                <OrderStatusBadge status={o.status} />
              </div>
              <p className="font-display font-bold text-primary">{formatCDF(Number(o.total))}</p>
              <p className="text-sm text-muted-foreground">Boutique : {o.stores?.name ?? "—"}</p>
              <p className="text-xs text-muted-foreground">{dateTime(o.created_at)}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
