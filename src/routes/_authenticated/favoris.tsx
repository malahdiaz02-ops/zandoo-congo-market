import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Heart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/zandoo/product-card";
import { favoritesQuery } from "@/lib/favorites";

export const Route = createFileRoute("/_authenticated/favoris")({
  loader: ({ context }) => context.queryClient.ensureQueryData(favoritesQuery(context.user.id)),
  head: () => ({
    meta: [
      { title: "Mes favoris — Zandoo" },
      { name: "description", content: "Retrouvez vos produits favoris sur Zandoo, la marketplace du Congo." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Mes favoris — Zandoo" },
      { property: "og:description", content: "Vos produits enregistrés sur Zandoo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FavoritesPage,
  errorComponent: FavoritesError,
  notFoundComponent: () => <p className="p-6 text-center">Favoris introuvables.</p>,
});

function FavoritesError() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-4 py-12 text-center" role="alert">
      <p className="mb-4">Impossible de charger tes favoris.</p>
      <Button onClick={() => void router.invalidate()}>Réessayer</Button>
    </div>
  );
}

function FavoritesPage() {
  const { user } = Route.useRouteContext();
  const { data: favorites } = useSuspenseQuery(favoritesQuery(user.id));
  const products = favorites.flatMap((favorite) => favorite.product ? [favorite.product] : []);

  return (
    <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-6">
      <h1 className="mb-6 flex items-center gap-3 font-display text-2xl font-extrabold sm:text-3xl">
        <Heart className="size-6 shrink-0 text-destructive" aria-hidden="true" /> Mes favoris
      </h1>
      {products.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-12 text-center">
          <Heart className="size-12 text-muted-foreground" aria-hidden="true" />
          <p className="break-words text-lg font-medium">{favorites.length === 0 ? "Tu n'as pas encore de favoris" : "Tes produits favoris ne sont pas disponibles pour le moment."}</p>
          <Button asChild className="min-h-11"><Link to="/">Voir les produits</Link></Button>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      )}
    </main>
  );
}