import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { isCategory } from "@/lib/categories";
import { isCommune } from "@/lib/communes";
import { sanitizeSearch } from "@/lib/format";
import { isPremium } from "@/lib/premium";
import { matchCategories, rankProducts, relevance, searchWords, type PriceSort } from "@/lib/search";

export type PublicProduct = {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string | null;
  imageUrl: string | null;
  storeName: string;
  commune: string | null;
  whatsapp: string | null;
  premium: boolean;
};

export type CatalogInput = {
  q?: string;
  cat?: string;
  tri?: string;
  /** "0" turns off "Boutique Premium en premier". */
  premium?: string;
  commune?: string;
  /** "1" = photo scanner: keep the category, use the words only to rank. */
  photo?: string;
};

const MAX_RESULTS = 60;

export const listPublishedProducts = createServerFn({ method: "GET" })
  .inputValidator((input: CatalogInput) => {
    const cat = String(input?.cat ?? "").slice(0, 40);
    const tri = input?.tri === "prix-asc" || input?.tri === "prix-desc" ? input.tri : undefined;
    return {
      q: sanitizeSearch(String(input?.q ?? "")).replace(/["'.:]/g, " ").trim(),
      cat: isCategory(cat) ? cat : "",
      commune: isCommune(input?.commune) ? String(input.commune) : "",
      tri: tri as PriceSort,
      premiumFirst: input?.premium !== "0",
      photo: input?.photo === "1",
    };
  })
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

    const words = searchWords(data.q);
    const wordCats = matchCategories(data.q);
    // Photo scanner with a chosen category: show the whole category, words only rank.
    const filterByWords = words.length > 0 && !(data.photo && data.cat);

    // Shops whose name matches a word ("Gombe Shop", "Collin iphone").
    let storeIds: string[] = [];
    if (filterByWords) {
      const { data: stores, error } = await supabase
        .from("stores")
        .select("id")
        .or(words.flatMap((w) => [`name.ilike.*${w}*`, `commune.ilike.*${w}*`]).join(","))
        .limit(100);
      if (error) console.error("search stores", error);
      storeIds = (stores ?? []).map((s) => s.id);
    }

    const nowIso = new Date().toISOString();
    const build = () => {
      let query = supabase
        .from("products")
        .select(
          "id, name, description, price, stock, category, image_url, created_at, stores!inner(name, whatsapp, premium_until, commune)",
        )
        .eq("is_active", true);
      if (data.cat) query = query.eq("category", data.cat);
      if (data.commune) query = query.eq("stores.commune", data.commune);
      if (filterByWords) {
        const ors = words.flatMap((w) => [`name.ilike.*${w}*`, `description.ilike.*${w}*`]);
        if (wordCats.length > 0) ors.push(`category.in.(${wordCats.join(",")})`);
        if (storeIds.length > 0) ors.push(`store_id.in.(${storeIds.join(",")})`);
        query = query.or(ors.join(","));
      }
      return data.tri
        ? query.order("price", { ascending: data.tri === "prix-asc" })
        : query.order("created_at", { ascending: false });
    };

    // Premium shops are fetched separately so they are never cut by the limit.
    const [premiumRes, latestRes] = await Promise.all([
      data.premiumFirst
        ? build().gt("stores.premium_until", nowIso).limit(MAX_RESULTS)
        : Promise.resolve({ data: [], error: null }),
      build().limit(200),
    ]);
    const error = premiumRes.error ?? latestRes.error;
    if (error) {
      console.error("listPublishedProducts", error);
      return { products: [], error: "Impossible de charger les produits pour le moment." };
    }

    const seen = new Set<string>();
    const rows = [...(premiumRes.data ?? []), ...(latestRes.data ?? [])].filter((r) =>
      seen.has(r.id) ? false : (seen.add(r.id), true),
    );
    const ranked = rankProducts(
      rows.map((r) => ({
        row: r,
        price: Number(r.price),
        premium: isPremium(r.stores.premium_until),
        createdAt: r.created_at ?? "",
        score: relevance(
          { name: r.name, description: r.description, storeName: r.stores.name, commune: r.stores.commune, category: r.category },
          words,
          data.photo ? [data.cat, ...wordCats] : wordCats,
        ),
      })),
      { sort: data.tri, premiumFirst: data.premiumFirst },
    ).slice(0, MAX_RESULTS);

    const paths = ranked.map((r) => r.row.image_url).filter((p): p is string => !!p);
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
      products: ranked.map(({ row: r, price, premium }) => ({
        id: r.id,
        name: r.name,
        price,
        stock: r.stock,
        category: r.category,
        imageUrl: r.image_url ? (signed.get(r.image_url) ?? null) : null,
        storeName: r.stores.name,
        commune: r.stores.commune,
        whatsapp: r.stores.whatsapp,
        premium,
      })),
    };
  });
