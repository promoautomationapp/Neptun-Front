import type { Product } from "../../domain/models";
import type { ColorVariantCandidate } from "./importedColorVariants";
import { namedFinish, sameColorVariantModel } from "./importedColorVariants";
import { normalize } from "./utils";

export type FinishDecision = {
  mode: "colors" | "set";
  swatches?: Record<string, string>;
  suggested?: boolean;
  caption?: string;
  finishes?: Record<string, string>;
};
export type FinishReview = {
  key: string;
  caption: string;
  items: { code: string; name: string; finish: string; hex?: string }[];
  canSuggest: boolean;
};

function explicitFinish(product: Product) {
  return (
    product.excelSource?.finish?.trim() ||
    Object.entries(product.specs || {})
      .find(([key]) => /^(?:colou?r|ngjyra|finish)$/.test(normalize(key)))?.[1]
      ?.toString()
      .trim()
  );
}

export function unknownFinishColumn(product: Product) {
  const label = product.excelSource?.finish?.trim();
  return (
    !!label &&
    namedFinish(label)?.color.name !== normalize(label).replace(/[ -]+/g, " ")
  );
}

const modelOption =
  /\d|\b(?:pro|max|plus|ultra|mini|lite|wifi|cellular|lte|gps|se|fe|oled|ram|ssd|edition|series|gen|xl|xs|small|large|medium|pack|set|bundle|with|inch|mm|gb|tb)\b/i;
const clean = (s: string) =>
  s
    .replace(/\s*\(demo\)\s*$/i, "")
    .trim()
    .replace(/\s+/g, " ");
const token = (s: string) => normalize(s).replace(/^[([,]+|[)\],]+$/g, "");

function modelCaption(words: string[], start: number, end: number) {
  return [...words.slice(0, start), ...words.slice(end)]
    .join(" ")
    .replace(/\s*[-–—|,;/:]+\s*$/, "")
    .replace(/^[-–—|,;/:]+\s*/, "");
}

// A finish can share words with another finish (e.g. two shades ending
// in "Mist"). Only extend the proposed span with literal adjacent words.
export function finishCaption(
  review: FinishReview,
  item: FinishReview["items"][number],
  finish: string,
) {
  if (finish === item.finish) return review.caption;
  if (!finish || modelOption.test(finish) || finish.length > 100) return null;
  const words = clean(item.name).split(" ");
  const phrase = finish.split(" ").map(token);
  const proposed = item.finish.split(" ").map(token).join(" ");
  if (!(" " + phrase.join(" ") + " ").includes(" " + proposed + " "))
    return null;
  const start = words.findIndex((_, i) =>
    phrase.every((word, j) => words[i + j] && token(words[i + j]!) === word),
  );
  if (start < 0) return null;
  const caption = modelCaption(words, start, start + phrase.length);
  return caption && /\d/.test(caption) ? caption : null;
}

// Compare both ends. A shared storage size or model after the color must
// survive, even when the finish is unknown or spans several words.
export function possibleFinishes(
  candidates: ColorVariantCandidate[],
): FinishReview | null {
  const first = candidates[0];
  if (
    !first ||
    candidates.length < 2 ||
    !first.sale ||
    candidates.some(
      (c) =>
        !c.eligible ||
        c.product.bundleProducts?.length ||
        c.sale !== first.sale ||
        Number(c.regular || 0) !== Number(first.regular || 0) ||
        normalize(c.product.brand || "") !==
          normalize(first.product.brand || "") ||
        (c.product.warranty &&
          first.product.warranty &&
          c.product.warranty !== first.product.warranty),
    )
  )
    return null;

  const names = candidates.map(({ product }) => clean(product.name).split(" "));
  const base = names[0]!;
  const shortest = Math.min(...names.map((name) => name.length));
  let start = 0;
  let end = 0;
  while (
    start < shortest &&
    names.every((name) => token(name[start]!) === token(base[start]!))
  )
    start++;
  while (
    start + end < shortest &&
    names.every(
      (name) => token(name.at(-end - 1)!) === token(base.at(-end - 1)!),
    )
  )
    end++;
  const caption = modelCaption(base, start, base.length - end);
  if (!caption || normalize(caption) === normalize(first.product.brand || ""))
    return null;
  const items = candidates.map(({ product, color }, index) => {
    const parts = names[index]!;
    const difference = parts
      .slice(start, parts.length - end)
      .join(" ")
      .replace(/^[([,]+|[)\],]+$/g, "");
    const label = explicitFinish(product);
    const finish = difference || label || color?.name || "";
    const match = namedFinish(finish)?.color;
    const hex =
      match?.name === normalize(finish).replace(/[ -]+/g, " ")
        ? match.hex
        : undefined;
    return { code: product.code, name: product.name, finish, hex };
  });
  if (
    new Set(items.map((item) => normalize(item.finish))).size < 2 ||
    items.some((item) => modelOption.test(item.finish))
  )
    return null;
  // Recheck facts independently of the shared worksheet position. Never
  // let a generated answer reconcile a hardware or specification conflict.
  const facts = (c: ColorVariantCandidate) => ({
    ...c.product,
    name: caption,
    regular: c.regular,
    sale: c.sale ?? undefined,
    excelSource: undefined,
    specs: c.product.excelSource?.preserveWorksheet
      ? Object.fromEntries(
          Object.entries(c.product.specs || {}).filter(([key]) =>
            /^(?:ram|storage|size|capacity|dimensions?|connectivity|memory|resolution|screen size|madhesia|kapaciteti|memoria|rezolucioni|dimensionet)\b/i.test(
              normalize(key),
            ),
          ),
        )
      : c.product.specs,
  });
  const canSuggest =
    items.every((item) => item.finish && item.finish.length <= 100) &&
    candidates.every((c) => sameColorVariantModel(facts(first), facts(c)));
  const key = JSON.stringify([
    caption,
    items,
    first.product.brand,
    first.regular,
    first.sale,
    canSuggest,
  ]);
  return { key, caption, items, canSuggest };
}

export function needsFinishDecision(
  review: FinishReview,
  decision?: FinishDecision,
) {
  return (
    !decision ||
    (decision.mode === "colors" &&
      review.items.some((item) => !item.hex && !decision.swatches?.[item.code]))
  );
}

export function combineReviewedFinishes(
  candidates: ColorVariantCandidate[],
  review: FinishReview,
  decision: FinishDecision,
) {
  const first = candidates[0]!;
  const product = structuredClone(first.product);
  product.name = decision.caption || review.caption;
  product.brochureVariants = candidates.flatMap(
    ({ product: member }, index) => {
      const item = review.items[index]!;
      const hex = decision.swatches?.[item.code] || item.hex;
      const color = hex
        ? {
            name:
              normalize(decision.finishes?.[item.code] || item.finish) ||
              item.code,
            hex,
          }
        : undefined;
      if (member.brochureVariants?.length)
        return member.brochureVariants.map((v) =>
          v.code === member.code && color ? { ...v, color } : v,
        );
      return [{ code: member.code, name: member.name, url: member.url, color }];
    },
  );
  const missing = candidates.flatMap((c) =>
    c.product.catalogMissing
      ? c.product.missingCatalogCodes || [c.product.code]
      : [],
  );
  if (missing.length) {
    product.catalogMissing = true;
    product.missingCatalogCodes = [...new Set(missing)];
  }
  return [{ ...first, product }];
}
