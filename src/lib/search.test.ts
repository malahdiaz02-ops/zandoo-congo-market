import { describe, expect, it } from "vitest";

import { matchCategories, normalizeText, rankProducts, relevance, searchWords } from "./search";

describe("matchCategories", () => {
  it("links common words to their category", () => {
    expect(matchCategories("chaussure")).toContain("mode");
    expect(matchCategories("robes")).toContain("mode");
    expect(matchCategories("iphone")).toContain("telephones");
    expect(matchCategories("Téléphone")).toContain("telephones");
  });
  it("finds nothing for unrelated words", () => {
    expect(matchCategories("Gombe")).toEqual([]);
  });
});

describe("relevance", () => {
  const p = { name: "iPhone 13", description: "Bon état", storeName: "Collin shop", commune: "Gombe", category: "telephones" };
  it("matches name, description, shop, commune", () => {
    expect(relevance(p, searchWords("iphone"), [])).toBeGreaterThan(0);
    expect(relevance(p, searchWords("etat"), [])).toBeGreaterThan(0);
    expect(relevance(p, searchWords("collin"), [])).toBeGreaterThan(0);
    expect(relevance(p, searchWords("gombe"), [])).toBeGreaterThan(0);
    expect(relevance(p, searchWords("robe"), [])).toBe(0);
  });
  it("ignores accents and case", () => {
    expect(normalizeText("Électronique")).toBe("electronique");
  });
});

describe("rankProducts", () => {
  const items = [
    { id: "a", price: 5000, premium: false, score: 0, createdAt: "2026-01-02" },
    { id: "b", price: 1000, premium: false, score: 0, createdAt: "2026-01-01" },
    { id: "c", price: 9000, premium: true, score: 0, createdAt: "2026-01-01" },
  ];
  it("sorts cheapest first, Premium on top when asked", () => {
    expect(rankProducts(items, { sort: "prix-asc", premiumFirst: true }).map((i) => i.id)).toEqual(["c", "b", "a"]);
    expect(rankProducts(items, { sort: "prix-asc", premiumFirst: false }).map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(rankProducts(items, { sort: "prix-desc", premiumFirst: false }).map((i) => i.id)).toEqual(["c", "a", "b"]);
  });
});
