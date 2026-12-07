import { useState, type MouseEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ImageOff, Loader2, MessageCircle, ShoppingBag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { OrderDialog } from "@/components/zandoo/order-dialog";
import { PremiumBadge } from "@/components/zandoo/premium-badge";
import { FavoriteButton } from "@/components/zandoo/favorite-button";
import { supabase } from "@/integrations/supabase/client";
import { categoryLabel } from "@/lib/categories";
import { formatCDF, whatsappLink } from "@/lib/format";
import type { PublicProduct } from "@/lib/products.functions";
import { cn } from "@/lib/utils";
import { boutiqueSlug } from "@/lib/boutiques";

/** Records the contact first, then opens WhatsApp (in a tab opened on click so phones don't block it). */
async function contactSeller(productId: string, link: string) {
  const win = window.open("", "_blank");
  if (win) win.opener = null;
  try {
    await Promise.race([
      supabase.rpc("log_contact", { _product_id: productId }),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  } catch (err) {
    console.error("log_contact", err);
  }
  if (win) win.location.href = link;
  else window.location.href = link;
}

export function ProductCard({ product, tag }: { product: PublicProduct; tag?: string }) {
  const link = whatsappLink(product.whatsapp, product.name);
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 5;
  const [opening, setOpening] = useState(false);

  async function onWhatsApp(e: MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    if (!link || opening) return;
    setOpening(true);
    await contactSeller(product.id, link);
    setOpening(false);
  }

  return (
    <article
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md",
        product.premium && "border-premium ring-1 ring-premium/60",
      )}
    >
      <div className="relative aspect-square overflow-hidden bg-muted">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="grid size-full place-items-center text-muted-foreground">
            <ImageOff className="size-8" aria-hidden="true" />
          </div>
        )}
        {soldOut && (
          <span className="absolute left-2 top-2 rounded-md bg-destructive px-2 py-0.5 text-xs font-semibold text-destructive-foreground">
            Rupture
          </span>
        )}
        {lowStock && (
          <span className="absolute left-2 top-2 rounded-md bg-warning px-2 py-0.5 text-xs font-semibold text-warning-foreground">
            Plus que {product.stock}
          </span>
        )}
        {tag && (
          <span className="absolute bottom-2 left-2 rounded-md bg-brand-deep/85 px-2 py-0.5 text-[10px] font-semibold text-brand-deep-foreground">
            {tag}
          </span>
        )}
        {product.premium && <PremiumBadge className="absolute right-2 top-2" />}
        <FavoriteButton productId={product.id} />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        {categoryLabel(product.category) && (
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {categoryLabel(product.category)}
          </p>
        )}
        <h3 className="line-clamp-2 font-sans text-sm font-medium leading-snug">{product.name}</h3>
        <p className="font-display text-lg font-bold text-primary">{formatCDF(product.price)}</p>
        <p className="truncate text-xs text-muted-foreground">
          par <Link to="/boutique/$slug" params={{ slug: boutiqueSlug(product.storeName, product.storeId) }} className="underline-offset-2 hover:text-primary hover:underline">{product.storeName}</Link>
          {product.commune ? ` · ${product.commune}` : ""}
        </p>
        <div className="mt-auto flex flex-col gap-1.5 pt-2">
          <OrderDialog product={product}>
            <Button size="sm" className="h-11 w-full" disabled={soldOut}>
              <ShoppingBag /> {soldOut ? "Épuisé" : "Commander"}
            </Button>
          </OrderDialog>
          {link ? (
            <Button asChild variant="whatsapp" size="sm" className="h-11 w-full">
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => void onWhatsApp(e)}
              >
                {opening ? <Loader2 className="animate-spin" /> : <MessageCircle />} WhatsApp
              </a>
            </Button>
          ) : (
            <Button variant="secondary" size="sm" className="h-11 w-full" disabled>
              Contact indisponible
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
