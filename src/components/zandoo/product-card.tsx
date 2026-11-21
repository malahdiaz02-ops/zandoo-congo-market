import { ImageOff, MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { categoryLabel } from "@/lib/categories";
import { formatCDF, whatsappLink } from "@/lib/format";
import type { PublicProduct } from "@/lib/products.functions";

export function ProductCard({ product }: { product: PublicProduct }) {
  const link = whatsappLink(product.whatsapp, product.name);
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 5;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-shadow hover:shadow-md">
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
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        {categoryLabel(product.category) && (
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {categoryLabel(product.category)}
          </p>
        )}
        <h3 className="line-clamp-2 font-sans text-sm font-medium leading-snug">{product.name}</h3>
        <p className="font-display text-lg font-bold text-primary">{formatCDF(product.price)}</p>
        <p className="truncate text-xs text-muted-foreground">par {product.storeName}</p>
        <div className="mt-auto pt-2">
          {link ? (
            <Button asChild variant="whatsapp" size="sm" className="w-full">
              <a href={link} target="_blank" rel="noopener noreferrer">
                <MessageCircle /> WhatsApp
              </a>
            </Button>
          ) : (
            <Button variant="secondary" size="sm" className="w-full" disabled>
              Contact indisponible
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
