import type { Campaign, Product } from "../../domain/models";
import { brochureBrandName, normalizeBrandLogoName } from "./brandLogos";
import { isExtraProductImage } from "./productArtwork";

export function placedBrandLogo(product: Product) {
  const words = (s: string) => s.toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const brand = words(brochureBrandName(product));
  return product.productArtworks?.find(layer => {
    if (!isExtraProductImage(layer) || layer.hidden || layer.opacity === 0) return false;
    const label = words(layer.label || "");
    return /^(?:BRAND |MANUFACTURER )?LOGO$/.test(label) ||
      (brand && /\bLOGO\b/.test(label) && ` ${label} `.includes(` ${brand} `));
  });
}

/** New brochures inherit saved logo assets, never the old card's coordinates. */
export function inheritUploadedBrandLogos(campaign: Campaign, accessible: readonly Campaign[]) {
  const chosen = new Set(Object.keys(campaign.brandLogos || {}).map(normalizeBrandLogoName));
  const recent = accessible.filter(c => !c.disabledAt && c.id !== campaign.id)
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  for (const previous of recent) {
    for (const p of campaignBrandLogoProducts(previous)) {
      const brand = normalizeBrandLogoName(brochureBrandName(p));
      if (!brand || chosen.has(brand)) continue;
      const source = placedBrandLogo(p)?.image || p.brandLogo;
      if (source && /^\/api\/assets\/[a-f0-9-]{36}$/i.test(source)) {
        (campaign.brandLogos ||= {})[brand] = source;
        chosen.add(brand);
      }
    }
  }
}

/** Includes set members, which can carry an independent manufacturer logo. */
export function campaignBrandLogoProducts(
  campaign: Pick<Campaign, "products">,
): Product[] {
  const result: Product[] = [];
  const visited = new Set<Product>();
  const visit = (product: Product) => {
    if (visited.has(product)) return;
    visited.add(product);
    result.push(product);
    product.bundleProducts?.forEach(visit);
  };
  campaign.products?.forEach(visit);
  return result;
}

/** Applies an explicit brochure-wide choice over imported per-product SVGs.
 * Other manufacturers, colors, placements and logo visibility stay unchanged. */
export function applyBrandLogoToMatchingProducts(
  campaign: Campaign,
  brand: unknown,
  source: string,
) {
  const key = normalizeBrandLogoName(brand);
  if (!key) return 0;
  campaign.brandLogos ||= {};
  for (const saved of Object.keys(campaign.brandLogos))
    if (saved !== key && normalizeBrandLogoName(saved) === key)
      delete campaign.brandLogos[saved];
  campaign.brandLogos[key] = source;
  let updated = 0;
  for (const product of campaignBrandLogoProducts(campaign)) {
    const matches = normalizeBrandLogoName(product.brand) === key;
    if (matches) {
      product.brandLogo = source;
      updated++;
    }
    for (const variant of product.brochureVariants || []) {
      const variantBrand =
        typeof variant.brand === "string" ? variant.brand : product.brand;
      if (normalizeBrandLogoName(variantBrand) === key)
        variant.brandLogo = source;
    }
  }
  return updated;
}
