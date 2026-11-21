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

export type Category = { slug: string; label: string; icon: LucideIcon };

export const CATEGORIES: Category[] = [
  { slug: "telephones", label: "Téléphones", icon: Smartphone },
  { slug: "mode", label: "Mode & Pagnes", icon: Shirt },
  { slug: "beaute", label: "Beauté", icon: Sparkles },
  { slug: "electronique", label: "Électronique", icon: Tv },
  { slug: "maison", label: "Maison", icon: Sofa },
  { slug: "alimentation", label: "Alimentation", icon: ShoppingBasket },
  { slug: "enfants", label: "Bébé & Enfants", icon: Baby },
  { slug: "autres", label: "Autres", icon: Package },
];

export function categoryLabel(slug: string | null | undefined): string | null {
  if (!slug) return null;
  return CATEGORIES.find((c) => c.slug === slug)?.label ?? null;
}
