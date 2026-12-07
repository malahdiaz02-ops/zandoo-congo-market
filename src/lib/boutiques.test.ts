import { describe, expect, it } from "vitest";
import { boutiqueSchema, boutiqueSlug, boutiqueUpdate, publicAddress, storeCoverPath } from "./boutiques";

describe("Boutique rules", () => {
  const input = { name: "Boutique RDC", description: "", whatsapp: "", seller_type: "online" as const, physical_address: "", show_address: false };
  it("allows an online seller without an address or cover", () => {
    expect(boutiqueSchema.safeParse(input).success).toBe(true);
    expect(boutiqueUpdate(input)).toMatchObject({ seller_type: "online", physical_address: null });
  });
  it("allows a physical seller without an address", () => {
    expect(boutiqueSchema.safeParse({ ...input, seller_type: "physical" }).success).toBe(true);
  });
  it("stores no address without explicit public consent", () => {
    expect(boutiqueUpdate({ ...input, seller_type: "physical", physical_address: "Adresse privée" }).physical_address).toBeNull();
  });
  it("publishes an address only for physical sellers with consent", () => {
    const store = { seller_type: "physical", show_address: true, physical_address: "12 avenue Congo" };
    expect(publicAddress(store)).toBe("12 avenue Congo");
    expect(publicAddress({ ...store, show_address: false })).toBeNull();
    expect(publicAddress({ ...store, seller_type: "online" })).toBeNull();
  });
  it("does not infer a type for an existing unconfigured shop", () => {
    expect(boutiqueUpdate({ ...input, seller_type: "" }).seller_type).toBeNull();
  });
  it("disambiguates identically named shops without a new slug column", () => {
    expect(boutiqueSlug("Étoile Congo", "A")).toBe("etoile-congo--A");
    expect(boutiqueSlug("Étoile Congo", "A")).not.toBe(boutiqueSlug("Étoile Congo", "B"));
  });
  it("authorizes only the active shop's dedicated cover folder", () => {
    const s = { id: "store-A", owner_id: "owner-A", is_active: true, cover_image_url: "owner-A/covers/store-A/photo.jpg" };
    expect(storeCoverPath(s)).toBe(s.cover_image_url);
    expect(storeCoverPath({ ...s, is_active: false })).toBeNull();
    expect(storeCoverPath({ ...s, cover_image_url: "owner-B/covers/store-A/photo.jpg" })).toBeNull();
    expect(storeCoverPath({ ...s, cover_image_url: "owner-A/product.jpg" })).toBeNull();
    expect(storeCoverPath({ ...s, cover_image_url: "owner-A/covers/store-B/photo.jpg" })).toBeNull();
  });
});