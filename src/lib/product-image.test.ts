import { describe, expect, it } from "vitest";

import { publishedImagePath, type ProductImageRecord } from "./product-image";

const published: ProductImageRecord = {
  image_url: "seller/product.jpg",
  is_active: true,
  stores: { is_active: true },
};

describe("public product images", () => {
  it("allows the photo of a published product in an active shop", () => {
    expect(publishedImagePath(published)).toBe("seller/product.jpg");
  });

  it("blocks the photo as soon as the product is hidden", () => {
    expect(publishedImagePath({ ...published, is_active: false })).toBeNull();
  });

  it("blocks the photo when the shop is suspended", () => {
    expect(publishedImagePath({ ...published, stores: { is_active: false } })).toBeNull();
  });

  it("blocks deleted products and products without a photo", () => {
    expect(publishedImagePath(null)).toBeNull();
    expect(publishedImagePath({ ...published, image_url: null })).toBeNull();
  });
});
