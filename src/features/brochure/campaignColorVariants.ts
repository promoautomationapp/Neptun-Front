import type { Campaign, Product } from "../../domain/models";
import {
  collapseImportedColorVariants,
  displayVariantName,
  productImportColor,
} from "./importedColorVariants";
import { productColors } from "./colors";
import { showProductColors, worksheetFinish } from "./worksheetDisplay";
import { worksheetSavings } from "./excelProducts";
import { parseBrochurePosition } from "./brochurePosition";
import { normalize, parsePrice } from "./utils";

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
  product.brochureVariants?.find((variant) => variant.color)?.color ||
  productImportColor(product) ||
  null;

function sourcePrice(product: Product, field: "regular" | "sale") {
  const label = field === "regular"
    ? /^(?:(?:retail|regular|original) price(?: before promo)?|[cq]mimi? i rregullt)$/
    : /^(?:promo(?:tion)? price|sale price|cmimi i ofertes|[cq]mimi?\s+happy)$/;
  const cell = Object.entries(product.excelSource?.cells || {}).find(([key]) =>
    label.test(normalize(key).trim()),
  );
  return parsePrice(cell?.[1]);
}

/** Some worksheets saved one model as a set of finishes, occasionally
 * with several SKUs already grouped under the first member. Project only
 * the printed caption and circles so edits keep the original card and layers. */
export function worksheetColorGroup(product: Product) {
  const members = product.bundleProducts;
  if (!product.brochureSharedBundleDetails || !product.excelSource?.namedFinishes ||
      !members || members.length < 2) return null;
  const first = members[0]!;
  const { brochurePage, brochureOrder } = retainedColorSlot(first);
  const sale = sourcePrice(first, "sale");
  const regular = sourcePrice(first, "regular");
  if (!brochurePage || brochureOrder === undefined || !(sale > 0 && regular > 0)) return null;

  const caption = worksheetFinish(first)?.caption ?? first.name;
  const finishes = new Set<string>();
  for (const member of members) {
    const slot = retainedColorSlot(member);
    const finish = worksheetFinish(member);
    if (!member.excelSource?.namedFinishes || member.bundleProducts?.length ||
        slot.brochurePage !== brochurePage || slot.brochureOrder !== brochureOrder ||
        sourcePrice(member, "sale") !== sale || sourcePrice(member, "regular") !== regular ||
        member.brand !== first.brand || member.warranty !== first.warranty ||
        normalize(finish?.caption ?? member.name) !== normalize(caption)) return null;
    const names = finish
      ? [finish.color.name]
      : member.brochureVariants?.flatMap(v => v.color ? [v.color.name] : []);
    if (!names?.length) return null;
    names.forEach(name => finishes.add(name));
  }
  if (finishes.size < 2) return null;
  const generated = members.map(member => member.name).join(" & ");
  const colors = product.brochureColorSwatches ? productColors(product) : members.flatMap(member => {
    const choices = productColors(member);
    if (!showProductColors(member, choices.length)) return [];
    return choices.map(color => ({
      ...color,
      variantCode: color.variantCode ??
        member.brochureVariants?.find(v => v.color?.name === color.name)?.code ?? member.code,
    }));
  });
  return {
    caption: product.name === generated ? caption : product.name,
    colors: [...new Map(colors.map(color => [color.id || color.name, color])).values()],
  };
}

/** Old imports sometimes represented interchangeable finishes as simultaneous
 * bundle members. A single-model group is recoverable only when the source
 * page and shared one-item price agree; a true multi-unit bundle stays intact. */
function legacyColorChoice(product: Product): Product {
  // New finish matches must not trigger the old price and artwork rewrite.
  if (worksheetColorGroup(product)) return product;
  // Earlier imports missed the short "Cmim i rregullt" header for non-catalog SKUs.
  const cells = product.excelSource?.cells;
  if (product.catalogMissing && !product.bundleProducts?.length && product.regular == null &&
      product.excelSource?.preserveWorksheet && cells && product.imageSearch?.status === "not_found" &&
      sourcePrice(product, "sale") === Number(product.sale)) {
    const regular = sourcePrice(product, "regular");
    if (regular > 0) return { ...product, regular, ...worksheetSavings(Object.values(cells),
      { headers: Object.keys(cells), preserveWorksheet: true }, regular, product.sale ?? null) };
  }
  const members = product.bundleProducts?.map(retainedColorSlot);
  const page =
    product.brochurePage ??
    members?.find((member) => Number.isInteger(member.brochurePage))
      ?.brochurePage;
  const order =
    product.brochureOrder ??
    members?.find((member) => Number.isInteger(member.brochureOrder))
      ?.brochureOrder;
  const positioned = Number.isInteger(page) && Number.isInteger(order);
  // Recover only automatically summed worksheet groups. Never undo a
  // designer's new price or turn a genuine two-model bundle into one item.
  // Imports between the single-swatch and named-finish releases could
  // produce a summed offer even when no member had variants of its own.
  const missedFinishes = product.excelSource?.separateAnnotations && !product.excelSource.namedFinishes &&
    members?.every(m => m.excelSource?.separateAnnotations && !m.excelSource.namedFinishes);
  if (positioned && product.excelSource?.preserveWorksheet && members?.length &&
      product.setSourceRows?.length && (missedFinishes || members.some(m => m.brochureVariants?.length)) &&
      !product.brochureImageManual && !product.brochureDetailOrderManual) {
    const regular = sourcePrice(members[0]!, "regular");
    const sale = sourcePrice(members[0]!, "sale");
    if (regular > 0 && sale > 0 && Math.round(Number(product.sale)*100) === Math.round(sale*100)*members.length &&
        (!product.regular || Math.round(Number(product.regular)*100) === Math.round(regular*100)*members.length) &&
        members.every(m => sourcePrice(m,"regular") === regular && sourcePrice(m,"sale") === sale)) {
      const choices = collapseImportedColorVariants(members.map(member => {
        const candidate: Product = missedFinishes && member.excelSource
          ? { ...member, excelSource: { ...member.excelSource, namedFinishes: true } }
          : member;
        return { product: candidate, regular, sale, color: variantColor(candidate) };
      }), true);
      if (choices.length === 1) {
        const primary = choices[0]!.product;
        const fixed = { ...product, ...primary, regular, sale: String(sale),
          brochurePage: product.brochurePage, brochureOrder: product.brochureOrder };
        if (missedFinishes) {
          // Keep the edited card and its details. Discard only generated set photos.
          if (product.brochureDetails) fixed.brochureDetails = product.brochureDetails;
          if (product.detailBlockPlacements) fixed.detailBlockPlacements = product.detailBlockPlacements;
          if (product.brochureImagePlacement) fixed.brochureImagePlacement = product.brochureImagePlacement;
          if (product.image) fixed.image = product.image;
        }
        delete fixed.bundleProducts;
        delete fixed.bundleCodes;
        delete fixed.bundleMemberDetails;
        delete fixed.brochureSharedBundleDetails;
        delete fixed.setSourceRows;
        const cells = primary.excelSource?.cells || {};
        Object.assign(fixed, worksheetSavings(Object.values(cells), {
          headers: Object.keys(cells), preserveWorksheet: true,
        }, regular, String(sale)));
        const extra = product.productArtworks?.filter(item => item.type !== "bundle-product");
        if (extra?.length) fixed.productArtworks = extra;
        else delete fixed.productArtworks;
        return fixed;
      }
    }
  }
  const sharedRegular = positioned && members?.some((member) =>
    sourcePrice(member, "regular") === Number(product.regular),
  );
  const sharedSale = positioned && members?.some((member) =>
    sourcePrice(member, "sale") === Number(product.sale),
  );
  if (
    !members ||
    members.length < 2 ||
    (!positioned && Boolean(product.setSourceRows?.length)) ||
    !(Number(product.regular) > 0) ||
    !(Number(product.sale) > 0) ||
    members.some(
      (member) =>
        member.bundleProducts?.length ||
        (Number.isInteger(page) &&
          Number.isInteger(member.brochurePage) &&
          member.brochurePage !== page) ||
        (sourcePrice(member, "regular") > 0
          ? sourcePrice(member, "regular") !== Number(product.regular)
          : !sharedRegular && Number(member.regular) > 0 && Number(member.regular) !== Number(product.regular)) ||
        (sourcePrice(member, "sale") > 0
          ? sourcePrice(member, "sale") !== Number(product.sale)
          : !sharedSale && Number(member.sale) > 0 && Number(member.sale) !== Number(product.sale)),
    )
  )
    return product;
  const choices = collapseImportedColorVariants(
    members.map((member) => ({
      product: member,
      color: variantColor(member),
      regular: product.regular,
      sale: Number(product.sale),
    })),
    positioned,
  );
  if (
    choices.length !== 1 ||
    (choices[0]!.product.brochureVariants?.length || 0) < 2
  )
    return product;
  const primary = choices[0]!.product;
  const memberPhoto = (product.productArtworks || []).find((artwork) =>
    artwork.type === "bundle-product" && !artwork.hidden && artwork.image &&
    primary.brochureVariants?.some((variant) => String(variant.code) === String(artwork.memberCode)),
  );
  const result: Product = {
    ...product,
    ...primary,
    category: primary.category,
    subcategory: primary.subcategory,
    categoryPath: primary.categoryPath,
    image: primary.image || primary.localImage || primary.imageUrl || memberPhoto?.image,
    regular: product.regular,
    sale: product.sale,
    brochurePage: page,
    brochureOrder: order,
  };
  delete result.bundleProducts;
  delete result.bundleCodes;
  delete result.brochureSharedBundleDetails;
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
): Product[] {
  const result: Product[] = [];
  const slots = new Map<string, number[]>();
  const pageOffers = new Map<number, number[]>();
  for (const source of products) {
    if (source.brochureKeepSlot) {
      result.push(source);
      continue;
    }
    const product = displayColorChoice(
      legacyColorChoice(retainedColorSlot(source)),
    );
    // A previous re-import may have kept both the single offer and the
    // erroneous set. Merge aliases only when recovery yields the same SKU.
    if (source.bundleProducts?.length && !product.bundleProducts && source.excelSource?.preserveWorksheet) {
      const prior = result.findIndex(item => item.code === product.code && item.brochurePage === product.brochurePage);
      if (prior >= 0) {
        const existing = result[prior]!;
        result[prior] = { ...existing, brochureVariants: [...new Map([
          ...(product.brochureVariants || []), ...(existing.brochureVariants || []),
        ].map(v => [v.code, v])).values()] };
        continue;
      }
    }
    const color = variantColor(product);
    const page = product.brochurePage;
    const canGroup = !product.bundleProducts?.length &&
      (Boolean(color) || (Number.isInteger(page) && Boolean(product.excelSource)));
    const slot =
      canGroup
        ? `${product.brochurePage ?? "unassigned"}:${product.brochureOrder ?? "unassigned"}`
        : null;
    let merged = false;
    if (slot) {
      const sameSlot = slots.get(slot) ?? [];
      const earlierPageOffers = page === undefined ? [] : (pageOffers.get(page) || []);
      const candidates = [...new Set([...sameSlot, ...earlierPageOffers])];
      for (const index of candidates) {
        const parent = result[index]!;
        const parentColor = variantColor(parent);
        const worksheet = Number.isInteger(page) &&
          Boolean(parent.excelSource || product.excelSource);
        // Across positions a new finish is evidence of a variant. Keep an
        // intentionally repeated offer in the same finish in its own slot.
        if (!sameSlot.includes(index) &&
          (!color || !parentColor || parentColor.hex === color.hex)) continue;
        const choices = collapseImportedColorVariants([
          { product: parent, color: parentColor },
          { product, color },
        ], worksheet);
        if (choices.length === 1) {
          result[index] = choices[0]!.product;
          merged = true;
          break;
        }
      }
    }
    if (merged) continue;
    if (slot) slots.set(slot, [...(slots.get(slot) || []), result.length]);
    if (canGroup && page !== undefined)
      pageOffers.set(page, [...(pageOffers.get(page) || []), result.length]);
    result.push(product);
  }
  return result;
}

/** Map saved cover/featured choices to the first SKU of a color-choice offer. */
export function brochureColorVariantCampaign(campaign: Campaign): Campaign {
  const source = campaign.products || [];
  const products = brochureColorVariantProducts(source);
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
        (String(candidate.code) === String(first.code) || candidate.brochureVariants?.some(v => v.code === first.code)) &&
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
