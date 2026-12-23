import type { Campaign, Product } from "../../domain/models";
import { brandLogoFor, brochureBrandLogoSource, brochureBrandName } from "./brandLogos";
import { isBlackFridayBrochure } from "./blackFridayDesign";
import { isAppleProduct } from "./productTypes";

type BrandArtwork = { name: string; source: string; catalog?: boolean };

export function bundleBrandArtworks(campaign: Campaign, product: Product): BrandArtwork[] {
  const pageAppleBrand = isBlackFridayBrochure(campaign) && product.hideBrandLogo !== false;
  if (pageAppleBrand && isAppleProduct(product)) return [];
  const brand = brochureBrandName(product);
  const composite =
    product.brandLogo ||
    (brand.includes(" / ")
      ? brandLogoFor(campaign, brand)
      : "");
  if (composite)
    return [{ name: brand || "NEPTUN", source: composite }];

  const members = product.bundleProducts || [];
  const memberLogos = members.map((member) => {
    const name = brochureBrandName(member);
    const prepared = member.brandLogo || brandLogoFor(campaign, name);
    return { name, source: prepared || member.brandImageUrl || "", catalog: !prepared && Boolean(member.brandImageUrl) };
  });
  const candidates = memberLogos.some(({ name }) => name)
    ? memberLogos
    : (brand || "NEPTUN")
        .split(/\s+\/\s+/)
        .map((name) => ({ name, source: brandLogoFor(campaign, name) }));
  const unique = new Map<string, BrandArtwork>();
  for (const item of candidates) {
    const key = item.name.trim().toUpperCase();
    if (pageAppleBrand && key === "APPLE") continue;
    if (key && !unique.get(key)?.source) unique.set(key, item);
  }
  return [...unique.values()];
}

export function BundleBrandArtwork({
  campaign,
  product,
}: {
  campaign: Campaign;
  product: Product;
}) {
  return bundleBrandArtworks(campaign, product)
    .filter(({ source }) => Boolean(source))
    .map(({ name, source, catalog }) => (
      <span className="large-bundle-brand-logo" key={name.toUpperCase()}>
        <img src={brochureBrandLogoSource(source)} data-catalog-brand-image={catalog || undefined} alt={name} loading="eager" draggable={false} />
      </span>
    ));
}
