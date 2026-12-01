import { resolveAsset } from "../../api/client";
import type { Campaign, Product } from "../../domain/models";
import { isBlackFridayBrochure } from "./blackFridayDesign";
import { coverProducts } from "./campaignPages";
import { usesBlueReferencePrice } from "./priceDesign";

export const ONLINE_SAVINGS_TEXT = "#202d53";
export const MIN_SAVINGS_BADGE_SIZE = 50;
export const MAX_SAVINGS_BADGE_SIZE = 200;

export function usesOnlineSavingsCircle(campaign: Partial<Campaign>) {
  return campaign.brochureReferenceDesign === "drilonin-eday";
}

const hex = (value?: string) =>
  /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value || "") ? value : undefined;

export function savingsBadgeColors(product: Product) {
  return {
    backgroundColor: hex(product.savingsBadge?.backgroundColor),
    textColor: hex(product.savingsBadge?.textColor),
  };
}

export function savingsBadgeImage(product: Product) {
  const image = product.savingsBadge?.image;
  return typeof image === "string" && image ? resolveAsset(image) : "";
}

export function savingsBadgeSize(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return Math.max(
    MIN_SAVINGS_BADGE_SIZE,
    Math.min(MAX_SAVINGS_BADGE_SIZE, Math.round(value)),
  );
}

export function savingsBadgeArtworkStyle(product: Product, origin: string) {
  const size = savingsBadgeSize(product.savingsBadge?.sizePercent);
  return size === undefined
    ? undefined
    : {
        scale: size / 100,
        transformOrigin: `var(--savings-artwork-origin, ${origin})`,
      };
}

export function savingsBadgeDefaults(campaign: Campaign, product: Product) {
  const manualPlacement = Object.keys(
    product.brochureContentPlacement?.saving || {},
  ).some((key) => key !== "hidden");
  const onCover = coverProducts(campaign).some(
    (offer) => String(offer.code) === String(product.code),
  );
  const sizePercent = savingsBadgeImage(product) || manualPlacement
    ? 100
    : onCover ? 110 : 104;
  if (usesOnlineSavingsCircle(campaign)) {
    return {
      backgroundColor: "#ffffff",
      textColor: ONLINE_SAVINGS_TEXT,
      sizePercent,
    };
  }
  return usesBlueReferencePrice(product, campaign)
    ? {
        backgroundColor: hex(campaign.pricePalette?.blue) || "#243a6a",
        textColor: "#ffffff",
        sizePercent: 100,
      }
    : {
        backgroundColor: "#ffffff",
        textColor:
          hex(campaign.pricePalette?.saving) ||
          (isBlackFridayBrochure(campaign) ? "#000000" : "#ef4023"),
        sizePercent,
      };
}
