import { CATEGORIES } from "@/lib/categories";

/** Lowercase, accent-free text: "Téléphone" -> "telephone". */
export function normalizeText(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Search words (2+ letters, max 5), accent-free. */
export function searchWords(query: string): string[] {
  const words = normalizeText(query)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);
  return [...new Set(words)].slice(0, 5);
}

function wordMatchesKeyword(word: string, keyword: string): boolean {
  const stem = word.replace(/(s|x)$/, "");
  if (keyword === word || keyword === stem) return true;
  // Partial typing ("chaus") or plural/longer forms ("chaussures", "telephones").
  if (word.length >= 4 && keyword.startsWith(word)) return true;
  return keyword.length >= 4 && stem.startsWith(keyword);
}

/** Category slugs a query points to: "chaussure" -> ["mode"], "iphone" -> ["telephones"]. */
export function matchCategories(query: string): string[] {
  const words = searchWords(query);
  if (words.length === 0) return [];
  return CATEGORIES.filter((c) => {
    const label = normalizeText(c.label);
    return words.some(
      (w) => c.keywords.some((k) => wordMatchesKeyword(w, k)) || (w.length >= 4 && label.includes(w)),
    );
  }).map((c) => c.slug);
}

export type Searchable = {
  name: string;
  description: string | null;
  storeName: string;
  commune?: string | null;
  category: string | null;
};

/**
 * Relevance of a product for the query words (0 = no match).
 * Name matches count most, then shop/commune, then description, then the category alone.
 */
export function relevance(item: Searchable, words: string[], categories: string[]): number {
  if (words.length === 0) return 0;
  const name = normalizeText(item.name);
  const store = normalizeText(`${item.storeName} ${item.commune ?? ""}`);
  const desc = normalizeText(item.description);
  let score = 0;
  for (const w of words) {
    if (name.includes(w)) score += 10;
    else if (store.includes(w)) score += 6;
    else if (desc.includes(w)) score += 4;
  }
  if (item.category && categories.includes(item.category)) score += 2;
  return score;
}

export type PriceSort = "prix-asc" | "prix-desc" | undefined;

export type Rankable = { price: number; premium: boolean; score: number; createdAt: string };

/** Orders results: optional Premium-first, then price (if chosen), else relevance, then newest. */
export function rankProducts<T extends Rankable>(
  items: T[],
  opts: { sort: PriceSort; premiumFirst: boolean },
): T[] {
  return [...items].sort((a, b) => {
    if (opts.premiumFirst && a.premium !== b.premium) return a.premium ? -1 : 1;
    if (opts.sort === "prix-asc" && a.price !== b.price) return a.price - b.price;
    if (opts.sort === "prix-desc" && a.price !== b.price) return b.price - a.price;
    if (a.score !== b.score) return b.score - a.score;
    return b.createdAt.localeCompare(a.createdAt);
  });
}
