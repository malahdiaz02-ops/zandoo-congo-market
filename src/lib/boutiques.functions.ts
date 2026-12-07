import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { boutiqueSlug, publicAddress, storeCoverPath } from "@/lib/boutiques";
import { isPremium } from "@/lib/premium";
import type { PublicProduct } from "@/lib/products.functions";

export const getPublicBoutique = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string }) => z.object({ slug: z.string().min(1).max(160).regex(/^[a-z0-9-]+$/) }).parse(input))
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
    if (!url || !key) throw new Error("La boutique est momentanément indisponible.");
    const db = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    const id = data.slug.split("--").at(-1);
    let storeId: string | null = z.string().uuid().safeParse(id).success ? id ?? null : null;
    if (!storeId) {
      const matches: string[] = [];
      for (let offset = 0; ; offset += 500) {
        const res = await db.from("stores").select("id, name").eq("is_active", true).order("id").range(offset, offset + 499);
        if (res.error) throw new Error("Impossible de charger la boutique.");
        for (const s of res.data) if (boutiqueSlug(s.name) === data.slug) matches.push(s.id);
        if (res.data.length < 500) break;
      }
      if (matches.length !== 1) return null;
      storeId = matches[0] ?? null;
    }
    if (!storeId) return null;
    const res = await db.from("stores").select("id, owner_id, name, description, whatsapp, commune, premium_until, is_active, cover_image_url, seller_type, physical_address, show_address").eq("id", storeId).eq("is_active", true).maybeSingle();
    if (res.error) throw new Error("Impossible de charger la boutique.");
    const s = res.data;
    if (!s) return null;
    const premium = isPremium(s.premium_until);
    const products: PublicProduct[] = [];
    for (let offset = 0; ; offset += 200) {
      const rows = await db.from("products").select("id, name, price, stock, category, image_url").eq("store_id", s.id).eq("is_active", true).order("created_at", { ascending: false }).order("id").range(offset, offset + 199);
      if (rows.error) throw new Error("Impossible de charger les produits de cette boutique.");
      products.push(...rows.data.map((p) => ({ id: p.id, name: p.name, price: Number(p.price), stock: p.stock, category: p.category, imageUrl: p.image_url ? `/api/public/product-image/${p.id}` : null, storeId: s.id, storeName: s.name, commune: s.commune, whatsapp: s.whatsapp, premium })));
      if (rows.data.length < 200) break;
    }
    return { id: s.id, name: s.name, slug: boutiqueSlug(s.name, s.id), description: s.description, whatsapp: s.whatsapp, commune: s.commune, premium, sellerType: s.seller_type, address: publicAddress(s), coverUrl: storeCoverPath(s) ? `/api/public/store-cover/${s.id}` : null, products };
  });