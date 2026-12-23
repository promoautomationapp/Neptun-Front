import type { BannerProduct, Campaign, Product } from "../../domain/models";
import { importCode } from "./productBundles";

// The catalog may have only a regular price. Match offers within this
// campaign, including rows removed from the grid to make room for a banner.
export function bannerPriceSources(campaign: Campaign) {
  const sources = new Map<string, Product>();
  const include = (product: Product) => {
    const code = importCode(product.code);
    if (!code || sources.has(code) || !(Number(product.sale) > 0)) return;
    sources.set(code, product);
  };
  campaign.products?.forEach(include);
  for (const entry of [...(campaign.brochureRecovery ?? [])].reverse())
    entry.products?.forEach(include);
  for (const offer of [...(campaign.removedBannerOffers ?? [])].reverse()) include(offer);
  return sources;
}

export function withBannerPrice<T extends BannerProduct>(
  product: T,
  sources: Map<string, Product>,
  fromCatalog = false,
): T {
  if (!fromCatalog && Number(product.sale) > 0) return product;
  const source = sources.get(importCode(product.code));
  if (!source || source === product) return product;
  return {
    ...product,
    regular: source.regular ?? product.regular,
    sale: source.sale,
    confirmedAboveRegular: source.confirmedAboveRegular,
    savingMode: source.savingMode,
    brochureSavings: source.brochureSavings,
    brochureSavingsManual: source.brochureSavingsManual,
    brochureInstallment: source.brochureInstallment,
    brochureInstallmentCount: source.brochureInstallmentCount,
    bannerMonthly: source.bannerMonthly,
    excelSource: source.excelSource ?? product.excelSource,
  };
}
