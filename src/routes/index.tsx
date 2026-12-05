import { useEffect, useRef, useState, type FormEvent } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import {
  Camera,
  LayoutGrid,
  Loader2,
  MessageCircle,
  ScanSearch,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  Truck,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { PhotoScanner, type PhotoSearch } from "@/components/zandoo/photo-scanner";
import { ProductCard } from "@/components/zandoo/product-card";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { COMMUNES } from "@/lib/communes";
import { listPublishedProducts } from "@/lib/products.functions";
import { cn } from "@/lib/utils";

type HomeSearch = {
  q?: string | undefined;
  cat?: string | undefined;
  tri?: "prix-asc" | "prix-desc" | undefined;
  commune?: string | undefined;
  premium?: "0" | undefined;
  photo?: "1" | undefined;
};

const str = (v: unknown, max: number) => (typeof v === "string" && v ? v.slice(0, max) : undefined);

const productsQuery = (s: HomeSearch) =>
  queryOptions({
    queryKey: ["published-products", s.q ?? "", s.cat ?? "", s.tri ?? "", s.commune ?? "", s.premium ?? "", s.photo ?? ""],
    queryFn: () =>
      listPublishedProducts({
        data: {
          q: s.q ?? "",
          cat: s.cat ?? "",
          tri: s.tri ?? "",
          commune: s.commune ?? "",
          premium: s.premium ?? "",
          photo: s.photo ?? "",
        },
      }),
    staleTime: 60_000,
  });

const ALL = "tout";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): HomeSearch => ({
    q: str(search["q"], 80),
    cat: str(search["cat"], 40),
    tri: search["tri"] === "prix-asc" || search["tri"] === "prix-desc" ? search["tri"] : undefined,
    commune: str(search["commune"], 60),
    premium: search["premium"] === "0" ? "0" : undefined,
    photo: search["photo"] === "1" ? "1" : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(productsQuery(deps)),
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
  const photoMode = search.photo === "1";
  const { data } = useSuspenseQuery(productsQuery(search));
  const loading = useRouterState({ select: (s) => s.status === "pending" });
  const [term, setTerm] = useState(q);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const lastSent = useRef(q);

  // Live search: update the results while the user types.
  useEffect(() => {
    const next = term.trim().slice(0, 80);
    if (next === lastSent.current) return;
    const t = setTimeout(() => {
      lastSent.current = next;
      void navigate({
        search: (prev) => ({ ...prev, q: next || undefined, photo: undefined }),
        replace: true,
      });
    }, 350);
    return () => clearTimeout(t);
  }, [term, navigate]);

  // Keep the box in sync when the search changes from a link or the photo scanner.
  useEffect(() => {
    if (q !== lastSent.current) {
      lastSent.current = q;
      setTerm(q);
    }
  }, [q]);

  function onSearch(e: FormEvent) {
    e.preventDefault();
    const next = term.trim().slice(0, 80);
    lastSent.current = next;
    void navigate({ search: (prev) => ({ ...prev, q: next || undefined, photo: undefined }) });
  }

  function setFilter(patch: Partial<HomeSearch>) {
    void navigate({ search: (prev) => ({ ...prev, ...patch }) });
  }

  function onPhoto(p: PhotoSearch) {
    setPhotoPreview(p.previewUrl);
    lastSent.current = p.q ?? "";
    setTerm("");
    void navigate({
      search: (prev) => ({ ...prev, q: p.q, cat: p.cat, photo: "1", tri: undefined }),
    });
  }

  function exitPhoto() {
    setPhotoPreview(null);
    lastSent.current = "";
    void navigate({ search: {} });
  }

  const filtered = !!q || !!cat || !!search.commune;
  const title = photoMode
    ? "Produits qui ressemblent à votre photo"
    : q
      ? `Résultats pour « ${q} »`
      : cat
        ? (categoryLabel(cat) ?? "Produits")
        : search.commune
          ? `Produits à ${search.commune}`
          : "Nouveautés sur Zandoo";

  return (
    <div>
      {/* Bande de recherche */}
      <section className="bg-brand-deep pb-4 pt-2 text-brand-deep-foreground">
        <div className="mx-auto max-w-6xl px-4">
          <form onSubmit={onSearch} className="flex gap-2" role="search">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="iPhone, chaussure, robe, Gombe…"
                aria-label="Rechercher un produit, une boutique ou une commune"
                maxLength={80}
                enterKeyHint="search"
                className="h-12 rounded-xl border-0 bg-card pl-10 pr-10 text-base text-foreground shadow-sm"
              />
              {loading && (
                <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
              )}
            </div>
            <PhotoScanner onSearch={onPhoto}>
              <Button
                type="button"
                variant="secondary"
                className="h-12 w-12 shrink-0 rounded-xl p-0"
                aria-label="Scanner une photo"
                title="Scanner une photo"
              >
                <Camera className="size-5" />
              </Button>
            </PhotoScanner>
            <Button type="submit" variant="accent" className="h-12 shrink-0 rounded-xl px-3.5 font-semibold sm:px-5" aria-label="Chercher">
              <Search className="sm:hidden" />
              <span className="hidden sm:inline">Chercher</span>
            </Button>
          </form>

          {/* Filtres */}
          <div className="mt-3 flex flex-wrap items-center gap-2 pb-1">
            <SlidersHorizontal className="size-4 shrink-0 opacity-80" aria-hidden="true" />
            <Select value={cat || ALL} onValueChange={(v) => setFilter({ cat: v === ALL ? undefined : v })}>
              <SelectTrigger className={filterTrigger} aria-label="Catégorie">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Toutes catégories</SelectItem>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.slug} value={c.slug}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={search.tri ?? ALL}
              onValueChange={(v) => setFilter({ tri: v === "prix-asc" || v === "prix-desc" ? v : undefined })}
            >
              <SelectTrigger className={filterTrigger} aria-label="Prix">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Prix : pertinence</SelectItem>
                <SelectItem value="prix-asc">Moins cher au plus cher</SelectItem>
                <SelectItem value="prix-desc">Plus cher au moins cher</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={search.commune ?? ALL}
              onValueChange={(v) => setFilter({ commune: v === ALL ? undefined : v })}
            >
              <SelectTrigger className={filterTrigger} aria-label="Commune">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Toutes communes</SelectItem>
                {COMMUNES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg bg-card px-3 text-sm font-medium text-foreground">
              <Star className="size-4 fill-premium text-premium" aria-hidden="true" />
              Premium en premier
              <Switch
                checked={search.premium !== "0"}
                onCheckedChange={(on) => setFilter({ premium: on ? undefined : "0" })}
                aria-label="Boutique Premium en premier"
              />
            </label>
          </div>

          {!filtered && !photoMode && (
            <div className="mt-4 flex flex-col gap-1">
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
        <div className="-mt-1 flex flex-wrap gap-2 py-4">
          <CategoryChip active={!cat} label="Tout" icon={LayoutGrid} to={undefined} />
          {CATEGORIES.map((c) => (
            <CategoryChip key={c.slug} active={cat === c.slug} label={c.label} icon={c.icon} to={c.slug} />
          ))}
        </div>
      </section>

      {/* Avantages */}
      {!filtered && !photoMode && (
        <section className="mx-auto grid max-w-6xl grid-cols-3 gap-2 px-4 pb-4 text-center text-xs sm:text-sm">
          <Perk icon={MessageCircle} text="Contact direct WhatsApp" />
          <Perk icon={ShieldCheck} text="Vendeurs vérifiés" />
          <Perk icon={Truck} text="Livraison avec le vendeur" />
        </section>
      )}

      {/* Produits */}
      <section className="mx-auto max-w-6xl px-4 pb-6">
        {photoMode && (
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
            {photoPreview ? (
              <img src={photoPreview} alt="Votre photo" className="size-14 shrink-0 rounded-lg border object-cover" />
            ) : (
              <ScanSearch className="size-8 shrink-0 text-primary" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Résultat par image - Vérifiez la ressemblance</p>
              <p className="truncate text-xs text-muted-foreground">
                {[categoryLabel(cat), q].filter(Boolean).join(" · ")}
              </p>
            </div>
            <Button variant="ghost" size="icon" onClick={exitPhoto} aria-label="Fermer la recherche photo">
              <X />
            </Button>
          </div>
        )}

        <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <h2 className="min-w-0 [overflow-wrap:anywhere] text-xl font-bold sm:text-2xl">{title}</h2>
          <span className="shrink-0 text-sm text-muted-foreground">
            {data.products.length} produit{data.products.length > 1 ? "s" : ""}
          </span>
        </div>

        {data.error && (
          <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm">{data.error}</p>
        )}

        {data.products.length === 0 ? (
          <EmptyState filtered={filtered || photoMode} term={photoMode ? "" : q} photo={photoMode} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {data.products.map((p) => (
              <ProductCard key={p.id} product={p} {...(photoMode ? { tag: "Résultat par image" } : {})} />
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

const filterTrigger =
  "h-9 w-auto shrink-0 gap-1.5 rounded-lg border-0 bg-card px-3 text-sm font-medium text-foreground";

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
      search={(prev) => ({ ...prev, cat: to, photo: undefined })}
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

function EmptyState({ filtered, term, photo }: { filtered: boolean; term: string; photo: boolean }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
      <Store className="size-10 text-muted-foreground" aria-hidden="true" />
      <p className="min-w-0 max-w-full [overflow-wrap:anywhere] font-display text-lg font-bold">
        {term
          ? `Aucun produit trouvé pour « ${term} ». Essayez un autre mot.`
          : photo
            ? "Aucun produit similaire pour le moment. Essayez une autre catégorie."
            : filtered
              ? "Aucun produit ne correspond"
              : "Les premiers produits arrivent bientôt"}
      </p>
      {!term && (
        <p className="max-w-sm text-sm text-muted-foreground">
          {filtered
            ? "Essayez un autre filtre ou une autre catégorie."
            : "Les vendeurs approuvés peuvent déjà publier leurs produits. Soyez parmi les premiers !"}
        </p>
      )}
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
