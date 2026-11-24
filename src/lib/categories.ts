import {
  Baby,
  Package,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Tv,
  type LucideIcon,
} from "lucide-react";

/** `keywords` are lowercase, accent-free words that point to the category (search + photo scanner). */
export type Category = { slug: string; label: string; icon: LucideIcon; keywords: string[] };

export const CATEGORIES: Category[] = [
  {
    slug: "telephones",
    label: "Téléphones",
    icon: Smartphone,
    keywords: [
      "telephone", "phone", "smartphone", "iphone", "samsung", "galaxy", "tecno", "infinix", "itel",
      "xiaomi", "redmi", "huawei", "oppo", "pixel", "nokia", "tablette", "ipad", "chargeur", "ecouteur",
      "airpods", "portable", "cellulaire",
    ],
  },
  {
    slug: "mode",
    label: "Mode & Pagnes",
    icon: Shirt,
    keywords: [
      "mode", "pagne", "wax", "vetement", "habit", "robe", "jupe", "chemise", "pantalon", "jean",
      "tshirt", "polo", "veste", "costume", "boubou", "chaussure", "basket", "sneaker", "sandale",
      "talon", "mocassin", "botte", "sac", "sacoche", "ceinture", "casquette", "chapeau", "montre",
      "bijou", "collier", "bracelet", "lunette",
    ],
  },
  {
    slug: "beaute",
    label: "Beauté",
    icon: Sparkles,
    keywords: [
      "beaute", "maquillage", "parfum", "creme", "lotion", "savon", "cheveux", "perruque", "meche",
      "vernis", "cosmetique", "huile", "rouge", "deodorant", "shampoing",
    ],
  },
  {
    slug: "electronique",
    label: "Électronique",
    icon: Tv,
    keywords: [
      "electronique", "tv", "tele", "television", "ordinateur", "laptop", "pc", "ecran", "radio",
      "enceinte", "baffle", "camera", "console", "playstation", "groupe", "solaire", "batterie",
      "ventilateur", "imprimante", "clavier", "souris",
    ],
  },
  {
    slug: "maison",
    label: "Maison",
    icon: Sofa,
    keywords: [
      "maison", "meuble", "canape", "sofa", "lit", "matelas", "chaise", "table", "cuisine",
      "casserole", "marmite", "assiette", "rideau", "drap", "decoration", "frigo", "refrigerateur",
      "congelateur", "lampe", "tapis",
    ],
  },
  {
    slug: "alimentation",
    label: "Alimentation",
    icon: ShoppingBasket,
    keywords: [
      "alimentation", "nourriture", "riz", "farine", "sucre", "lait", "boisson", "jus", "biere", "eau",
      "poisson", "viande", "poulet", "fufu", "manioc", "pondu", "fruit", "legume", "pain",
    ],
  },
  {
    slug: "enfants",
    label: "Bébé & Enfants",
    icon: Baby,
    keywords: ["bebe", "enfant", "jouet", "couche", "poussette", "biberon", "layette", "cartable"],
  },
  { slug: "autres", label: "Autres", icon: Package, keywords: [] },
];

export function categoryLabel(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return CATEGORIES.find((c) => c.slug === slug)?.label ?? null;
}

export function isCategory(slug: string | null | undefined): boolean {
  return !!slug && CATEGORIES.some((c) => c.slug === slug);
}
