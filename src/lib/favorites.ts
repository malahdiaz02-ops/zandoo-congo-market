import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { isPremium } from "@/lib/premium";
import type { PublicProduct } from "@/lib/products.functions";

export type Favorite = { productId: string; product: PublicProduct | null };

export const favoritesQuery = (userId: string | null) =>
  queryOptions({
    queryKey: ["favorites", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Favorite[]> => {
      if (!userId) return [];
      const favorites: Favorite[] = [];
      const pageSize = 200;
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await supabase
          .from("favorites")
          .select("product_id, products(id, name, price, stock, category, image_url, is_active, stores(name, whatsapp, premium_until, commune, is_active))")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        for (const row of data ?? []) {
          const p = row.products;
          const store = p?.stores;
          favorites.push({
            productId: row.product_id,
            product: p?.is_active && store?.is_active ? {
              id: p.id,
              name: p.name,
              price: Number(p.price),
              stock: p.stock,
              category: p.category,
              imageUrl: p.image_url ? `/api/public/product-image/${p.id}` : null,
              storeName: store.name,
              commune: store.commune,
              whatsapp: store.whatsapp,
              premium: isPremium(store.premium_until),
            } : null,
          });
        }
        if ((data?.length ?? 0) < pageSize) return favorites;
      }
    },
  });

/** Insert-only: a concurrent duplicate is already the requested saved state. */
export async function setFavorite(userId: string, productId: string, saved: boolean) {
  if (saved) {
    const { error } = await supabase.from("favorites").insert({ user_id: userId, product_id: productId });
    if (error && error.code !== "23505") throw error;
  } else {
    const { error } = await supabase.from("favorites").delete().eq("user_id", userId).eq("product_id", productId);
    if (error) throw error;
  }
}