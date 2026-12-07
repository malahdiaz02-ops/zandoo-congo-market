import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => {
  const chain = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(), maybeSingle: vi.fn() };
  return { chain, from: vi.fn(() => chain) };
});
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({ inputValidator: () => ({ handler: (fn: (input: unknown) => unknown) => (input: unknown) => fn(input) }) }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ from: mock.from }) }));
import { getPublicBoutique } from "./boutiques.functions";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  for (const fn of [mock.chain.select, mock.chain.eq, mock.chain.order]) fn.mockReturnValue(mock.chain);
});
const id = "459b7fe2-150a-46cb-b242-5811927fa434";
it("scopes every product page to the selected shop and published products, including beyond 200 rows", async () => {
  mock.chain.maybeSingle.mockResolvedValue({ data: { id, owner_id: "owner", name: "Congo", is_active: true, premium_until: null, cover_image_url: null, seller_type: "online", physical_address: null, show_address: false }, error: null });
  const product = { id: "p", name: "Produit", price: 1000, stock: 2, category: null, image_url: null };
  mock.chain.range.mockResolvedValueOnce({ data: Array.from({ length: 200 }, (_, i) => ({ ...product, id: `p${i}` })), error: null }).mockResolvedValueOnce({ data: [{ ...product, id: "p200" }], error: null });
  const result = await getPublicBoutique({ data: { slug: `congo--${id}` } });
  expect(result?.products).toHaveLength(201);
  expect(result?.products.every((p) => p.storeId === id)).toBe(true);
  expect(mock.chain.eq.mock.calls.filter(([key]) => key === "store_id")).toEqual([["store_id", id], ["store_id", id]]);
  expect(mock.chain.eq.mock.calls.filter(([key]) => key === "is_active")).toEqual([["is_active", true], ["is_active", true], ["is_active", true]]);
  expect(mock.chain.range.mock.calls).toEqual([[0, 199], [200, 399]]);
});
it("does not query products when the shop is unavailable", async () => {
  mock.chain.maybeSingle.mockResolvedValue({ data: null, error: null });
  expect(await getPublicBoutique({ data: { slug: `congo--${id}` } })).toBeNull();
  expect(mock.from).not.toHaveBeenCalledWith("products");
});