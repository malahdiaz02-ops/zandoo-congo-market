import { useState, type FormEvent } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { LayoutGrid, Search, Store, Truck, MessageCircle, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProductCard } from "@/components/zandoo/product-card";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { listPublishedProducts } from "@/lib/products.functions";
import { cn } from "@/lib/utils";

type HomeSearch = { q?: string | undefined; cat?: string | undefined };

const productsQuery = (q: string, cat: string) =>
  queryOptions({
    queryKey: ["published-products", q, cat],
    queryFn: () => listPublishedProducts({ data: { q, cat } }),
    staleTime: 60_000,
  });

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): HomeSearch => ({
    q: typeof search["q"] === "string" && search["q"] ? search["q"].slice(0, 80) : undefined,
    cat: typeof search["cat"] === "string" && search["cat"] ? search["cat"].slice(0, 40) : undefined,
  }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", cat: search.cat ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(productsQuery(deps.q, deps.cat)),
  head: () => ({
    meta: [
      { title: "Zandoo — Achetez et vendez partout en RDC" },
      {
        name: "description",
        content:
          "Téléphones, mode, beauté, maison… Trouvez les meilleurs produits des vendeurs congolais et contactez-les sur WhatsApp.",
      },
      { property: "og:title", content: "Zandoo — Achetez et vendez partout en RDC" },
      {
        property: "og:description",
        content: "La marketplace du Congo : prix en CDF et contact direct avec les vendeurs sur WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
  errorComponent: HomeError,
  notFoundComponent: () => <p className="p-8 text-center">Aucun produit trouvé.</p>,
});

function HomeError() {
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md p-8 text-center">
      <p className="mb-4">Impossible d'afficher les produits pour le moment.</p>
      <Button onClick={() => void router.invalidate()}>Réessayer</Button>
    </div>
  );
}

function HomePage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const q = search.q ?? "";
  const cat = search.cat ?? "";
  const { data } = useSuspenseQuery(productsQuery(q, cat));
  const [term, setTerm] = useState(q);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    navigate({ search: (prev) => ({ ...prev, q: term.trim() || undefined }) });
  }

  const title = q
    ? `Résultats pour « ${q} »`
    : cat
      ? (categoryLabel(cat) ?? "Produits")
      : "Nouveautés sur Zandoo";

  return (
    <div>
      {/* Bande de recherche */}
      <section className="bg-brand-deep pb-6 pt-2 text-brand-deep-foreground">
        <div className="mx-auto max-w-6xl px-4">
          <form onSubmit={onSearch} className="flex gap-2" role="search">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Rechercher un produit…"
                aria-label="Rechercher un produit"
                maxLength={80}
                className="h-12 rounded-xl border-0 bg-card pl-10 text-base text-foreground shadow-sm"
              />
            </div>
            <Button type="submit" variant="accent" className="h-12 rounded-xl px-5 font-semibold">
              Chercher
            </Button>
          </form>
          {!q && !cat && (
            <div className="mt-5 flex flex-col gap-1">
              <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">
                Tout le Congo, <span className="text-accent">en un clic.</span>
              </h1>
              <p className="text-sm text-brand-deep-foreground/80 sm:text-base">
                Achetez auprès des vendeurs de chez vous et payez en francs congolais.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Catégories */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="no-scrollbar -mt-1 flex gap-2 overflow-x-auto py-4">
          <CategoryChip active={!cat} label="Tout" icon={LayoutGrid} to={undefined} />
          {CATEGORIES.map((c) => (
            <CategoryChip key={c.slug} active={cat === c.slug} label={c.label} icon={c.icon} to={c.slug} />
          ))}
        </div>
      </section>

      {/* Avantages */}
      {!q && !cat && (
        <section className="mx-auto grid max-w-6xl grid-cols-3 gap-2 px-4 pb-4 text-center text-xs sm:text-sm">
          <Perk icon={MessageCircle} text="Contact direct WhatsApp" />
          <Perk icon={ShieldCheck} text="Vendeurs vérifiés" />
          <Perk icon={Truck} text="Livraison avec le vendeur" />
        </section>
      )}

      {/* Produits */}
      <section className="mx-auto max-w-6xl px-4 pb-6">
        <div className="mb-3 flex items-end justify-between gap-2">
          <h2 className="text-xl font-bold sm:text-2xl">{title}</h2>
          <span className="text-sm text-muted-foreground">
            {data.products.length} produit{data.products.length > 1 ? "s" : ""}
          </span>
        </div>

        {data.error && (
          <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm">{data.error}</p>
        )}

        {data.products.length === 0 ? (
          <EmptyState filtered={!!q || !!cat} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {data.products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Appel vendeur */}
      <section className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col items-start gap-3 rounded-2xl bg-accent p-5 text-accent-foreground sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-extrabold">Vous vendez quelque chose ?</h2>
            <p className="text-sm opacity-80">Ouvrez votre boutique Zandoo gratuitement et touchez tout le pays.</p>
          </div>
          <Button asChild className="bg-brand-deep text-brand-deep-foreground hover:bg-brand-deep/90">
            <Link to="/vendeur">
              <Store /> Devenir vendeur
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function CategoryChip({
  active,
  label,
  icon: Icon,
  to,
}: {
  active: boolean;
  label: string;
  icon: (typeof CATEGORIES)[number]["icon"];
  to: string | undefined;
}) {
  return (
    <Link
      to="/"
      search={{ cat: to }}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-foreground hover:border-primary/50 hover:text-primary",
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}

function Perk({ icon: Icon, text }: { icon: typeof Truck; text: string }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border bg-card p-3">
      <Icon className="size-5 text-primary" aria-hidden="true" />
      <span className="font-medium leading-tight">{text}</span>
    </div>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <Store className="size-10 text-muted-foreground" aria-hidden="true" />
      <p className="font-display text-lg font-bold">
        {filtered ? "Aucun produit ne correspond" : "Les premiers produits arrivent bientôt"}
      </p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {filtered
          ? "Essayez un autre mot ou une autre catégorie."
          : "Les vendeurs approuvés peuvent déjà publier leurs produits. Soyez parmi les premiers !"}
      </p>
      {filtered ? (
        <Button asChild variant="outline">
          <Link to="/" search={{}}>
            Voir tous les produits
          </Link>
        </Button>
      ) : (
        <Button asChild>
          <Link to="/vendeur">Ouvrir ma boutique</Link>
        </Button>
      )}
    </div>
  );
}
