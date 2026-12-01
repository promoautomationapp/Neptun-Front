import type { Campaign, Product } from "../../domain/models";
import {
  collapseImportedColorVariants,
  displayVariantName,
  productImportColor,
} from "./importedColorVariants";
import { parseBrochurePosition } from "./brochureImport";
import { normalize } from "./utils";

const positionNumber = (value: unknown, minimum: number) => {
  if (value === undefined || value === null || value === "") return undefined;
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum && number <= 999
    ? number
    : undefined;
};

/** Older snapshots retained the worksheet cell but lost the typed slot fields.
 * Recover missing fields only; a later explicit page move remains authoritative. */
function retainedColorSlot(product: Product): Product {
  const page = positionNumber(product.brochurePage, 1);
  const order = positionNumber(product.brochureOrder, 0);
  const cell = Object.entries(product.excelSource?.cells || {}).find(([key]) =>
    /^(?:brochure\s*position|position|pozicion(?:i)?(?:\s+i\s+broshures)?)$/.test(
      normalize(key).trim(),
    ),
  );
  const source = parseBrochurePosition(cell?.[1]);
  const nextPage = page ?? source?.page;
  const nextOrder =
    order ??
    (source && (!page || page === source.page) ? source.order : undefined);
  if (nextPage === product.brochurePage && nextOrder === product.brochureOrder)
    return product;
  return {
    ...product,
    ...(nextPage === undefined ? {} : { brochurePage: nextPage }),
    ...(nextOrder === undefined ? {} : { brochureOrder: nextOrder }),
  };
}

const variantColor = (product: Product) =>
  productImportColor(product) ||
  product.brochureVariants?.find((variant) => variant.color)?.color ||
  null;

/** Old imports sometimes represented interchangeable finishes as simultaneous
 * bundle members. A single-model group is recoverable only when the source
 * slot and shared one-item price agree; a true multi-unit bundle stays intact. */
function legacyColorChoice(product: Product): Product {
  const members = product.bundleProducts?.map(retainedColorSlot);
  const page =
    product.brochurePage ??
    members?.find((member) => Number.isInteger(member.brochurePage))
      ?.brochurePage;
  const order =
    product.brochureOrder ??
    members?.find((member) => Number.isInteger(member.brochureOrder))
      ?.brochureOrder;
  if (
    !members ||
    members.length < 2 ||
    !(Number(product.regular) > 0) ||
    !(Number(product.sale) > 0) ||
    members.some(
      (member) =>
        member.bundleProducts?.length ||
        (Number.isInteger(page) &&
          Number.isInteger(member.brochurePage) &&
          member.brochurePage !== page) ||
        (Number.isInteger(order) &&
          Number.isInteger(member.brochureOrder) &&
          member.brochureOrder !== order) ||
        !variantColor(member) ||
        (Number(member.regular) > 0 &&
          Number(member.regular) !== Number(product.regular)) ||
        (Number(member.sale) > 0 &&
          Number(member.sale) !== Number(product.sale)),
    )
  )
    return product;
  const choices = collapseImportedColorVariants(
    members.map((member) => ({
      product: member,
      color: variantColor(member),
      regular: Number(member.regular) > 0 ? member.regular : product.regular,
      sale: Number(product.sale),
    })),
  );
  if (
    choices.length !== 1 ||
    (choices[0]!.product.brochureVariants?.length || 0) < 2
  )
    return product;
  const primary = choices[0]!.product;
  const result: Product = {
    ...product,
    ...primary,
    category: primary.category,
    subcategory: primary.subcategory,
    categoryPath: primary.categoryPath,
    regular: product.regular,
    sale: product.sale,
    brochurePage: page,
    brochureOrder: order,
  };
  delete result.bundleProducts;
  delete result.bundleCodes;
  delete result.bundleMemberDetails;
  delete result.setSourceRows;
  // Keep editable extra artwork, but remove the generated duplicate photos.
  const artworks = [
    ...(primary.productArtworks || []),
    ...(product.productArtworks || []).filter(
      (item) => item.type !== "bundle-product" && !item.memberCode,
    ),
  ];
  if (artworks.length) result.productArtworks = artworks;
  else delete result.productArtworks;
  if (!primary.brochureDetails) delete result.brochureDetails;
  if (!primary.brochureCode) delete result.brochureCode;
  if (!primary.brandLogo) delete result.brandLogo;
  return result;
}

function displayColorChoice(product: Product): Product {
  if (
    product.bundleProducts?.length ||
    (product.brochureVariants?.length || 0) < 2
  )
    return product;
  const name = displayVariantName(product.name, variantColor(product));
  return name === product.name ? product : { ...product, name };
}

/** Legacy snapshots bypassed import-time grouping. Display the same strict
 * color choices in every design without changing a stored campaign on load. */
export function brochureColorVariantProducts(
  products: readonly Product[],
  coverColorSlots: false | "lower" | "all" = false,
): Product[] {
  const result: Product[] = [];
  const slots = new Map<string, number[]>();
  const lowerCover: number[] = [];
  let featuredCoverSeen = false;
  for (const source of products) {
    const product = displayColorChoice(
      legacyColorChoice(retainedColorSlot(source)),
    );
    const color = variantColor(product);
    const onCover = Boolean(coverColorSlots) && product.brochurePage === 1;
    const canCombineCoverColors =
      onCover && (coverColorSlots === "all" || featuredCoverSeen) && Boolean(product.excelSource);
    featuredCoverSeen ||= onCover;
    const slot =
      color && !product.bundleProducts?.length
        ? `${product.brochurePage ?? "unassigned"}:${product.brochureOrder ?? "unassigned"}`
        : null;
    let merged = false;
    if (slot) {
      const sameSlot = slots.get(slot) ?? [];
      const candidates = canCombineCoverColors
        ? [...new Set([...sameSlot, ...lowerCover])]
        : sameSlot;
      for (const index of candidates) {
        const parent = result[index]!;
        // Across the two lower cover slots, require a genuinely different
        // finish. The featured offer and interior slots keep their own order.
        if (
          !sameSlot.includes(index) &&
          variantColor(parent)?.hex === color?.hex
        )
          continue;
        const choices = collapseImportedColorVariants([
          { product: parent, color: variantColor(parent) },
          { product, color },
        ]);
        if (choices.length === 1) {
          result[index] = choices[0]!.product;
          merged = true;
          break;
        }
      }
    }
    if (merged) continue;
    if (slot) slots.set(slot, [...(slots.get(slot) || []), result.length]);
    if (slot && canCombineCoverColors) lowerCover.push(result.length);
    result.push(product);
  }
  return result;
}

/** Map saved cover/featured choices to the first SKU of a color-choice offer. */
export function brochureColorVariantCampaign(campaign: Campaign): Campaign {
  const source = campaign.products || [];
  const products = brochureColorVariantProducts(
    source,
    campaign.brochureReferenceDesign === "drilonin-shtator"
      ? "lower"
      : ["drilonin-eday", "drilonin-gusht"].includes(campaign.brochureReferenceDesign || "")
        ? "all"
        : false,
  );
  const sameProducts =
    products.length === source.length &&
    products.every((product, index) => product === source[index]);
  const aliases = new Map<string, string>();
  for (const product of products) {
    aliases.set(String(product.code), String(product.code));
    for (const variant of product.brochureVariants || [])
      aliases.set(String(variant.code), String(product.code));
  }
  for (const product of source) {
    if (!product.bundleProducts?.length) continue;
    const first = product.bundleProducts[0]!;
    const parent = products.find(
      (candidate) =>
        String(candidate.code) === String(first.code) &&
        product.bundleProducts!.every((member) =>
          candidate.brochureVariants?.some(
            (variant) => String(variant.code) === String(member.code),
          ),
        ),
    );
    if (parent) aliases.set(String(product.code), String(parent.code));
  }
  const code = (value: string) => aliases.get(String(value)) || value;
  const coverCodes = campaign.coverProductCodes
    ? [...new Set(campaign.coverProductCodes.map(code))]
    : undefined;
  const coverBannerCode = campaign.coverBannerProductCode
    ? code(campaign.coverBannerProductCode)
    : campaign.coverBannerProductCode;
  const placements = campaign.coverElementPlacements;
  let remappedPlacements = placements;
  for (const [key, placement] of Object.entries(placements || {})) {
    if (!key.startsWith("product-")) continue;
    const target = `product-${code(key.slice("product-".length))}`;
    if (key === target) continue;
    if (remappedPlacements === placements)
      remappedPlacements = { ...placements };
    // The primary SKU wins if both variants had saved frames. Otherwise retain
    // the selected color's frame so custom designs do not lose manual edits.
    remappedPlacements![target] ??= placement;
    delete remappedPlacements![key];
  }
  if (
    sameProducts &&
    coverCodes?.length === campaign.coverProductCodes?.length &&
    coverCodes?.every(
      (value, index) => value === campaign.coverProductCodes?.[index],
    ) !== false &&
    coverBannerCode === campaign.coverBannerProductCode &&
    remappedPlacements === placements
  )
    return campaign;
  return {
    ...campaign,
    products,
    ...(remappedPlacements
      ? { coverElementPlacements: remappedPlacements }
      : {}),
    ...(coverCodes ? { coverProductCodes: coverCodes } : {}),
    ...(coverBannerCode ? { coverBannerProductCode: coverBannerCode } : {}),
  };
}

/** An explicit edit makes the displayed offer concrete before its first-SKU
 * name/price/image changes, so raw variant rows cannot reappear afterward. */
export function materializeCampaignColorVariants(campaign: Campaign): boolean {
  const next = brochureColorVariantCampaign(campaign);
  if (next === campaign) return false;
  campaign.products = next.products;
  if (next.coverProductCodes)
    campaign.coverProductCodes = next.coverProductCodes;
  if (next.coverBannerProductCode)
    campaign.coverBannerProductCode = next.coverBannerProductCode;
  if (next.coverElementPlacements)
    campaign.coverElementPlacements = next.coverElementPlacements;
  return true;
}
