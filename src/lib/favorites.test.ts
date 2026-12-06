import { beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => {
  const chain = {
    select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(),
    insert: vi.fn(), delete: vi.fn(),
  };
  return { chain, from: vi.fn(() => chain) };
});
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: sdk.from } }));

import { favoritesQuery, setFavorite } from "./favorites";

beforeEach(() => {
  vi.resetAllMocks();
  sdk.from.mockReturnValue(sdk.chain);
  for (const fn of [sdk.chain.select, sdk.chain.eq, sdk.chain.order, sdk.chain.delete]) {
    fn.mockReturnValue(sdk.chain);
  }
});

describe("Favorites ownership", () => {
  it("keeps account A and B in distinct caches and scopes reads to the requested owner", async () => {
    sdk.chain.range.mockResolvedValue({ data: [], error: null });
    const a = favoritesQuery("account-A");
    const b = favoritesQuery("account-B");
    expect(a.queryKey).not.toEqual(b.queryKey);
    if (!a.queryFn || !b.queryFn) throw new Error("Query function missing");
    await a.queryFn({} as never);
    expect(sdk.chain.eq).toHaveBeenLastCalledWith("user_id", "account-A");
    await b.queryFn({} as never);
    expect(sdk.chain.eq).toHaveBeenLastCalledWith("user_id", "account-B");
  });

  it("writes only the current user's product favorite", async () => {
    sdk.chain.insert.mockResolvedValue({ error: null });
    await setFavorite("account-A", "product-1", true);
    expect(sdk.chain.insert).toHaveBeenCalledWith({ user_id: "account-A", product_id: "product-1" });
  });

  it("accepts a duplicate without granting or performing an update", async () => {
    sdk.chain.insert.mockResolvedValue({ error: { code: "23505" } });
    await expect(setFavorite("account-A", "product-1", true)).resolves.toBeUndefined();
    expect(sdk.chain.delete).not.toHaveBeenCalled();
  });

  it("scopes removal to both owner and product", async () => {
    sdk.chain.eq.mockReturnValueOnce(sdk.chain).mockResolvedValueOnce({ error: null });
    await setFavorite("account-B", "product-2", false);
    expect(sdk.chain.eq.mock.calls).toEqual([["user_id", "account-B"], ["product_id", "product-2"]]);
  });

  it("does not swallow forbidden writes", async () => {
    sdk.chain.insert.mockResolvedValue({ error: { code: "42501" } });
    await expect(setFavorite("account-A", "product-1", true)).rejects.toEqual({ code: "42501" });
  });

  it("retains favorite ids but never displays hidden products or inactive shops", async () => {
    const product = { id: "p", name: "Produit", price: 22000, stock: 2, category: null, image_url: "owner/photo.jpg", is_active: true,
      stores: { name: "Boutique", whatsapp: null, premium_until: null, commune: "Gombe", is_active: true } };
    sdk.chain.range.mockResolvedValue({ data: [
      { product_id: "published", products: product },
      { product_id: "hidden", products: { ...product, is_active: false } },
      { product_id: "suspended", products: { ...product, stores: { ...product.stores, is_active: false } } },
      { product_id: "unreadable", products: null },
    ], error: null });
    const query = favoritesQuery("account-A");
    if (!query.queryFn) throw new Error("Query function missing");
    const result = await query.queryFn({} as never);
    expect(result.map((row) => row.productId)).toEqual(["published", "hidden", "suspended", "unreadable"]);
    expect(result.filter((row) => row.product).length).toBe(1);
    expect(result[0]?.product?.imageUrl).toBe("/api/public/product-image/p");
  });

  it("paginates instead of silently losing favorites beyond the page limit", async () => {
    sdk.chain.range.mockResolvedValueOnce({ data: Array.from({ length: 200 }, (_, i) => ({ product_id: String(i), products: null })), error: null })
      .mockResolvedValueOnce({ data: [{ product_id: "200", products: null }], error: null });
    const query = favoritesQuery("account-A");
    if (!query.queryFn) throw new Error("Query function missing");
    const result = await query.queryFn({} as never);
    expect(result.length).toBe(201);
    expect(sdk.chain.range.mock.calls).toEqual([[0, 199], [200, 399]]);
  });
});