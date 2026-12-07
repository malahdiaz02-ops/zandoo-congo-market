import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { MapPin, MessageCircle, Store, Globe, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/zandoo/product-card";
import { PremiumBadge } from "@/components/zandoo/premium-badge";
import { getPublicBoutique } from "@/lib/boutiques.functions";
import { normalizePhone } from "@/lib/format";

const boutiqueQuery = (slug: string) => queryOptions({ queryKey: ["public-boutique", slug], queryFn: async () => {
  const shop = await getPublicBoutique({ data: { slug } });
  if (!shop) throw notFound();
  return shop;
}, staleTime: 0 });

export const Route = createFileRoute("/boutique/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(boutiqueQuery(params.slug)),
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.name} — Boutique Zandoo` : "Boutique indisponible — Zandoo";
    const description = loaderData?.description || "Découvrez les produits de cette boutique sur Zandoo, la marketplace de RDC.";
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
  },
  component: BoutiquePage,
  notFoundComponent: () => <div className="mx-auto max-w-6xl px-4 py-12"><h1 className="text-2xl font-bold">Boutique introuvable</h1><p className="my-4 text-muted-foreground">Cette boutique n’est pas disponible publiquement.</p><Button asChild><Link to="/" search={{}}>Retour à l’accueil</Link></Button></div>,
  errorComponent: () => { const router = useRouter(); return <div className="p-8 text-center"><p className="mb-4">Impossible de charger cette boutique.</p><Button onClick={() => void router.invalidate()}>Réessayer</Button></div>; },
});

function BoutiquePage() {
  const { slug } = Route.useParams();
  const { data: shop } = useSuspenseQuery(boutiqueQuery(slug));
  const phone = normalizePhone(shop.whatsapp);
  return <div className="min-w-0">
    {shop.coverUrl && <div className="w-full bg-muted"><img src={shop.coverUrl} alt={`Couverture de ${shop.name}`} className="mx-auto aspect-[2/1] w-full max-w-6xl object-cover sm:aspect-[3/1]" /></div>}
    <section className="border-b bg-card">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <Link to="/" search={{}} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />Accueil</Link>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2"><Store className="size-6 shrink-0 text-primary" /><h1 className="min-w-0 [overflow-wrap:anywhere] text-3xl font-extrabold sm:text-4xl">{shop.name}</h1>{shop.premium && <PremiumBadge />}</div>
            {shop.description && <p className="mt-3 max-w-2xl whitespace-pre-wrap [overflow-wrap:anywhere] text-muted-foreground">{shop.description}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {shop.sellerType === "online" && <p className="flex items-center gap-2"><Globe className="size-4 shrink-0 text-primary" />Vente en ligne uniquement</p>}
              {shop.commune && <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0 text-primary" />{shop.commune}</p>}
            </div>
            {shop.address && <p className="mt-3 flex items-start gap-2 whitespace-pre-wrap [overflow-wrap:anywhere] text-sm"><MapPin className="mt-0.5 size-4 shrink-0 text-primary" />{shop.address}</p>}
          </div>
          {phone && <Button asChild variant="whatsapp" className="min-h-11 w-full shrink-0 sm:w-auto"><a href={`https://wa.me/${phone}?text=${encodeURIComponent(`Bonjour, je souhaite contacter la boutique ${shop.name} sur Zandoo.`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a></Button>}
        </div>
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2"><h2 className="text-xl font-bold">Les produits de la boutique</h2><span className="text-sm text-muted-foreground">{shop.products.length} produit{shop.products.length > 1 ? "s" : ""}</span></div>
      {shop.products.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">{shop.products.map((p) => <ProductCard key={p.id} product={p} />)}</div> : <p className="py-12 text-center text-muted-foreground">Cette boutique n’a pas encore de produits publiés.</p>}
    </section>
  </div>;
}