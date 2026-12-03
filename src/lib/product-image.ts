export type ProductImageRecord = {
  image_url: string | null;
  is_active: boolean | null;
  stores: { is_active: boolean | null } | null;
};

/** Only a published product in an active shop may expose its image publicly. */
export function publishedImagePath(product: ProductImageRecord | null): string | null {
  if (!product?.is_active || !product.stores?.is_active) return null;
  const path = product.image_url?.trim();
  return path || null;
}
