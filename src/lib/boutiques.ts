import { z } from "zod";

export function boutiqueSlug(name: string, id?: string): string {
  const base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100) || "boutique";
  return id ? `${base}--${id}` : base;
}

export function publicAddress(store: { seller_type: string | null; show_address: boolean | null; physical_address: string | null }): string | null {
  return store.seller_type === "physical" && store.show_address === true ? store.physical_address?.trim() || null : null;
}

export function storeCoverPath(store: { id: string; owner_id: string; is_active: boolean | null; cover_image_url: string | null } | null): string | null {
  if (!store?.is_active) return null;
  const path = store.cover_image_url;
  return path?.startsWith(`${store.owner_id}/covers/${store.id}/`) && !path.includes("..") ? path : null;
}

export const boutiqueSchema = z.object({
  name: z.string().trim().min(2, "Entrez le nom de la boutique").max(80),
  description: z.string().trim().max(1000),
  whatsapp: z.string().trim().max(20).refine((v) => !v || /^[+0-9 ]{9,20}$/.test(v), "Numéro WhatsApp invalide"),
  seller_type: z.enum(["", "physical", "online"]),
  physical_address: z.string().trim().max(500),
  show_address: z.boolean(),
});

export function boutiqueUpdate(input: z.infer<typeof boutiqueSchema>) {
  const publishAddress = input.seller_type === "physical" && input.show_address;
  return {
    name: input.name,
    description: input.description || null,
    whatsapp: input.whatsapp || null,
    seller_type: input.seller_type || null,
    show_address: publishAddress,
    physical_address: publishAddress ? input.physical_address || null : null,
  };
}