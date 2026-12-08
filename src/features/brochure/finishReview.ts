import type { ColorVariantCandidate } from "./importedColorVariants";
import { worksheetModel } from "./importedColorVariants";
import { normalize } from "./utils";

export type FinishDecision = { mode: "colors" | "set"; swatches?: Record<string, string> };
export type FinishReview = {
  key: string;
  caption: string;
  items: { code: string; name: string; finish: string; hex?: string }[];
};

// Only ask when otherwise identical offers still differ by a short, unknown
// suffix. Never infer a color from a different capacity, size or model number.
export function possibleFinishes(candidates: ColorVariantCandidate[]): FinishReview | null {
  const first = candidates[0];
  if (!first || candidates.length < 2 || !first.sale || candidates.some(c =>
    !c.eligible || c.sale !== first.sale || Number(c.regular || 0) !== Number(first.regular || 0) ||
    normalize(c.product.brand || "") !== normalize(first.product.brand || "") ||
    (c.product.warranty && first.product.warranty && c.product.warranty !== first.product.warranty)
  )) return null;
  const names = candidates.map(c => worksheetModel(c.product).caption.split(/\s+/));
  let count = 0;
  while (names[0]![count] && names.every(n => normalize(n[count] || "") === normalize(names[0]![count]!))) count++;
  const caption = names[0]!.slice(0, count).join(" ");
  if (!/\d/.test(caption) && count < 3) return null;
  const items = candidates.map(({ product, color }, index) => {
    const remainder = names[index]!.slice(count).join(" ");
    return {
      code: product.code, name: product.name,
      finish: [remainder, color?.name].filter(Boolean).join(" ") || product.excelSource?.finish || "",
      hex: color?.hex,
    };
  });
  if (items.some(item => /\d|\b(?:pro|max|plus|ultra|mini|lite|wifi|cellular|lte|gps|se|fe|oled|ram|ssd)\b/i.test(item.finish) ||
      item.finish.split(/\s+/).length > 5)) return null;
  if (!items.some(item => item.finish)) return null;
  return { key: JSON.stringify(items.map(item => [item.code, item.name])), caption, items };
}

export function combineReviewedFinishes(candidates: ColorVariantCandidate[], review: FinishReview, decision: FinishDecision) {
  const first = candidates[0]!;
  const product = structuredClone(first.product);
  product.name = review.caption;
  product.brochureVariants = candidates.flatMap(({ product: member }, index) => {
    const item = review.items[index]!;
    const hex = decision.swatches?.[item.code] || item.hex;
    const color = hex ? { name: item.finish || item.code, hex } : undefined;
    if (member.brochureVariants?.length) return member.brochureVariants.map(v =>
      v.code === member.code && color ? { ...v, color } : v);
    return [{ code: member.code, name: member.name, url: member.url, color }];
  });
  const missing = candidates.flatMap(c => c.product.catalogMissing
    ? c.product.missingCatalogCodes || [c.product.code] : []);
  if (missing.length) {
    product.catalogMissing = true;
    product.missingCatalogCodes = [...new Set(missing)];
  }
  return [{ ...first, product }];
}
