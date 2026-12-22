import type { Product } from "../../domain/models";
import {
  combineReviewedFinishes,
  possibleFinishes,
  type FinishDecision,
  type FinishReview,
} from "./finishReview";
import {
  worksheetModel,
  type ColorVariantCandidate,
} from "./importedColorVariants";
import { normalize } from "./utils";

// Catalog selections have no shared worksheet position. Only compare priced
// selections of the same brand, category and model family in this picker.
export function catalogFinishReview(
  products: Product[],
  decisions: Record<string, FinishDecision>,
) {
  const groups = new Map<string, ColorVariantCandidate[]>();
  for (const product of products) {
    if (product.bundleProducts?.length || product.brochureVariants?.length)
      continue;
    const name = normalize(product.name);
    const family = name.match(/\S*\d\S*/g)?.join(" ") || name.split(" ")[0];
    const key = JSON.stringify([
      normalize(product.brand || ""),
      product.categoryPath || product.subcategory || product.category,
      family,
      Number(product.regular),
      Number(product.sale),
    ]);
    const candidates = groups.get(key) || [];
    candidates.push({
      product,
      eligible: true,
      color: worksheetModel(product).color ?? null,
      regular: product.regular,
      sale: Number(product.sale),
    });
    groups.set(key, candidates);
  }
  const reviews: FinishReview[] = [];
  const replacements = new Map<Product, Product[]>();
  for (const candidates of groups.values()) {
    const review = possibleFinishes(candidates);
    if (!review || !review.canSuggest) continue;
    const known = review.items.every((item) => item.hex);
    if (!known) reviews.push(review);
    const decision: FinishDecision | undefined = known
      ? { mode: "colors" }
      : decisions[review.key];
    if (decision?.mode !== "colors") continue;
    const [offer] = combineReviewedFinishes(candidates, review, decision);
    for (const { product } of candidates) replacements.set(product, []);
    replacements.set(candidates[0]!.product, [offer!.product]);
  }
  return {
    reviews,
    products: products.flatMap((p) => replacements.get(p) ?? [p]),
  };
}
