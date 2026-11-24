import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { sanitizeSearch } from "@/lib/format";
import { isPremium } from "@/lib/premium";

export type PublicProduct = {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string | null;
  imageUrl: string | null;
  storeName: string;
  whatsapp: string | null;
  premium: boolean;
};

export const listPublishedProducts = createServerFn({ method: "GET" })
  .inputValidator((input: { q?: string; cat?: string }) => ({
    q: sanitizeSearch(String(input?.q ?? "")),
    cat: String(input?.cat ?? "").slice(0, 40),
  }))
  .handler(async ({ data }): Promise<{ products: PublicProduct[]; error: string | null }> => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
    if (!url || !key) {
      console.error("Supabase public configuration missing");
      return { products: [], error: "Le catalogue est momentanément indisponible." };
    }

    const supabase = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });

    const nowIso = new Date().toISOString();
    const build = () => {
      let query = supabase
        .from("products")
        .select(
          "id, name, price, stock, category, image_url, stores!inner(name, whatsapp, premium_until)",
        )
        .eq("is_active", true);
      if (data.q) query = query.ilike("name", `%${data.q}%`);
      if (data.cat) query = query.eq("category", data.cat);
      return query;
    };

    // Les boutiques Premium passent en premier, puis toutes les nouveautés.
    const [premiumRes, latestRes] = await Promise.all([
      build()
        .gt("stores.premium_until", nowIso)
        .order("created_at", { ascending: false })
        .limit(60),
      build().order("created_at", { ascending: false }).limit(60),
    ]);
    const error = premiumRes.error ?? latestRes.error;
    if (error) {
      console.error("listPublishedProducts", error);
      return { products: [], error: "Impossible de charger les produits pour le moment." };
    }
    const seen = new Set<string>();
    const rows = [...(premiumRes.data ?? []), ...(latestRes.data ?? [])]
      .filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)))
      .slice(0, 60);

    const paths = rows.map((r) => r.image_url).filter((p): p is string => !!p);
    const signed = new Map<string, string>();
    if (paths.length > 0) {
      const { data: urls } = await supabase.storage
        .from("product-images")
        .createSignedUrls(paths, 60 * 60 * 6);
      for (const u of urls ?? []) {
        if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl);
      }
    }

    return {
      error: null,
      products: rows.map((r) => ({
        id: r.id,
        name: r.name,
        price: Number(r.price),
        stock: r.stock,
        category: r.category,
        imageUrl: r.image_url ? (signed.get(r.image_url) ?? null) : null,
        storeName: r.stores.name,
        whatsapp: r.stores.whatsapp,
        premium: isPremium(r.stores.premium_until),
      })),
    };
  });
