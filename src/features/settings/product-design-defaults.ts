import type { CSSProperties } from "react";
import type { Campaign, Placement, Product } from "../../domain/models";
import {
  productDesignSchema,
  type ProductDesignDefaults,
} from "./settings.schema";
import {
  defaultProductImageScale,
  isTelevision,
  otherScreenInches,
  tvScreenInches,
} from "../brochure/tvSpecs";
import {
  hasApplePhotos,
  isDishwasher,
  isMobilePhone,
  isSamsungGalaxyPhone,
  usesSharedProductDefaults,
} from "../brochure/productTypes";
import { normalizedDetail } from "../brochure/detailFacts";

const baseline = productDesignSchema.parse({});

/** Consult the brochure snapshot only. Later workspace changes never restyle saved work. */
export function productDesignFor(
  campaign: Partial<Campaign> = {},
): ProductDesignDefaults {
  const parsed = productDesignSchema.safeParse(campaign.productDesign);
  return parsed.success ? parsed.data : baseline;
}

function sharedPhotoScale(product: Partial<Product>) {
  const text = normalizedDetail(`${product.subcategory || ""} ${product.name || ""}`);
  if (/\b(?:frigorifer\w*|ngrires\w*|friz\w*|refrigerators?|fridges?|freezers?|rroba?larese\w*|rrobatharese\w*|washing machines?|washers?|dryers?)\b/.test(text))
    return 1.25;
  if (/\bimac\b/.test(text)) return 1.2;
  if (/\b(?:fshese\s+vertikale|stick\s+vacuums?|cordless\s+vacuums?)\b/.test(text))
    return 1.25;
  if (isDishwasher(product)) return 1.1;
  if (isMobilePhone(product) || isSamsungGalaxyPhone(product) || otherScreenInches(product))
    return 1.15;
  return 1.06;
}

export function defaultPhotoPlacement(
  product: Partial<Product>,
  campaign: Partial<Campaign>,
  detailPlacement: string,
  _hero = false,
) {
  const photo = productDesignFor(campaign).photo;
  if (photo.mode === "custom")
    return { x: photo.x, y: photo.y, scale: photo.scale };
  // Keep the inch curve intact in every design. Enlarging and then capping it
  // made 55/65/75-inch TVs share the same default size in the Classic preset.
  const audioAccessory =
    campaign.brochureReferenceDesign?.startsWith("drilonin-") &&
    !hasApplePhotos(product) &&
    /\b(?:kufje|headphones?|earphones?|earbuds?|buds)\b/i.test(
      `${product.name || ""} ${product.subcategory || ""}`,
    );
  const fittedScale = audioAccessory
    ? 0.89
    : photo.automaticTvSizing ? defaultProductImageScale(product) : 1;
  const referenceTvSizing =
    campaign.brochureReferenceDesign?.startsWith("drilonin-") &&
    photo.automaticTvSizing &&
    tvScreenInches(product);
  const scale = referenceTvSizing
    ? 1 - (1 - fittedScale) * 0.16
    : usesSharedProductDefaults(campaign) && !isTelevision(product)
      ? sharedPhotoScale(product)
      : fittedScale;
  return {
    x:
      detailPlacement === "left"
        ? 63
        : detailPlacement === "right"
          ? 37
          : otherScreenInches(product)
            ? 46
            : 50,
    y: otherScreenInches(product) ? 56 : 50,
    scale,
  };
}

export function defaultDetailFill(
  campaign: Partial<Campaign>,
  automatic: boolean,
) {
  const fill = productDesignFor(campaign).details.fill;
  const reference = campaign.brochureReferenceDesign;
  const previousPresetFill = reference?.startsWith("drilonin-") &&
    (reference === "drilonin-shtator" ? "filled" : "outline");
  return fill === "automatic" || fill === previousPresetFill
    ? automatic
    : fill === "filled";
}

export function hasManualDetailLayout(product: Product) {
  return Boolean(product.brochureContentPlacement?.specs) ||
    Object.values(product.detailBlockPlacements || {}).some((value) =>
      value.x !== undefined || value.y !== undefined ||
      value.width !== undefined || value.height !== undefined,
    );
}

/** Explicitly moved/resized price and savings regions retain their exact saved scale. */
export function defaultRegionScale(
  campaign: Partial<Campaign>,
  kind: "price" | "saving",
  placement?: Placement,
): CSSProperties {
  if (placement) return {};
  const defaults = productDesignFor(campaign);
  const scale = kind === "price" ? defaults.priceScale : defaults.savingsScale;
  return scale === 1
    ? {}
    : { scale, transformOrigin: kind === "price" ? "right bottom" : "center" };
}

export function productTypographyStyle(
  campaign: Partial<Campaign>,
): CSSProperties {
  const { typography, divider } = productDesignFor(campaign);
  return {
    ...(typography.font !== "automatic"
      ? { "--product-default-font": `"${typography.font}", Arial, sans-serif` }
      : {}),
    ...(typography.nameScale !== 1
      ? { "--product-name-scale": typography.nameScale }
      : {}),
    ...(typography.codeScale !== 1
      ? { "--product-code-scale": typography.codeScale }
      : {}),
    ...(typography.detailScale !== 1
      ? { "--product-detail-scale": typography.detailScale }
      : {}),
    ...(divider.color ? { "--product-divider-color": divider.color } : {}),
    ...(divider.lightColor
      ? { "--product-divider-light-color": divider.lightColor }
      : {}),
  } as CSSProperties;
}

/** Page edits take priority field by field over the snapshotted grid defaults. */
export function productGridStyle(
  campaign: Partial<Campaign>,
  spacing?: Record<string, unknown> | null,
): CSSProperties {
  const grid = productDesignFor(campaign).grid;
  if (!spacing && grid.mode === "automatic") return {};
  const effective = { ...grid, ...spacing };
  const columnGap = `${effective.horizontal}cqw`;
  return {
    columnGap,
    "--brochure-column-gap": columnGap,
    rowGap: `${effective.vertical}cqw`,
    "--brochure-content-gap": `${effective.content}cqw`,
  } as CSSProperties;
}
