import type {
  Artwork,
  BannerOfferPlacement,
  BannerProduct,
  Box,
  Campaign,
  Product,
} from "../../domain/models";
import { resolveBrochureFormat } from "./brochureFormat";
import { resolvedPageAppearance } from "./pageAppearance";
import { CAMPAIGN_DATE_LAYER } from "./brochureDates";
import { coverProducts } from "./campaignPages";
import { coverProductPlacements } from "./coverElements";
import { blackCollectionHeadingInset } from "./blackFridayDesign";
import { isBundleOffer } from "./productBundles";
import type { CSSProperties } from "react";

export type PageBannerKind = "color" | "text" | "image";
export const TRANSPARENT_BANNER_COLOR = "#00000000";

// A previous gradient or opacity must not survive a switch to a plain fill.
// The background photo and its separately chosen effects stay intact.
export function plainBannerFill(backgroundColor = TRANSPARENT_BANNER_COLOR) {
  return { backgroundColor, bannerGradient: undefined, bannerFillOpacity: undefined };
}

export function transparentBannerFill(artwork: Artwork) {
  return !artwork.bannerGradient &&
    (!artwork.backgroundColor || /^#[a-f0-9]{6}00$/i.test(artwork.backgroundColor));
}

const bounded = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

export function productBannerHasContent(artwork: Artwork) {
  return Boolean(
    artwork.image ||
    (artwork.type === "text" && artwork.text?.trim()) ||
    (artwork.productBanner?.layout !== "image-only" &&
      artwork.productBanner?.offer),
  );
}

export function bannerProductOffer(
  product: Product & Pick<BannerProduct, "bundlePhotos">,
  layered = false,
): BannerProduct {
  return {
    code: product.code,
    name: product.name,
    excelSource: product.excelSource?.preserveWorksheet
      ? product.excelSource
      : undefined,
    brochureSavings: product.excelSource?.preserveWorksheet
      ? product.brochureSavings
      : undefined,
    brochureSavingsManual: product.brochureSavingsManual,
    savingMode:
      layered || product.excelSource?.preserveWorksheet
        ? product.savingMode
        : undefined,
    image:
      layered && product.showImage === false
        ? undefined
        : product.image ||
          product.localImage ||
          product.imageUrl ||
          product.thumbnail,
    brand: product.brand,
    brochureBrandManual: product.brochureBrandManual,
    brandLogo: product.brandLogo,
    brandImageUrl: product.brandImageUrl,
    hideBrandLogo: product.hideBrandLogo,
    regular: product.regular,
    sale: product.sale,
    confirmedAboveRegular: product.confirmedAboveRegular,
    bannerMonthly: product.bannerMonthly,
    brochureInstallment: product.brochureInstallment,
    brochureInstallmentCount: product.brochureInstallmentCount,
    brochureVariants: product.brochureVariants,
    brochureColorSwatches: product.brochureColorSwatches,
    hideColors: product.hideColors,
    catalogMissing: product.catalogMissing,
    category: product.category,
    categoryPath: product.categoryPath,
    warranty: product.warranty,
    specs: product.specs,
    ...(layered && {
      brochureDetails: product.brochureDetails,
      url: product.url,
      bundlePhotos:
        product.bundlePhotos ??
        (isBundleOffer(product)
          ? product.bundleProducts?.map((member, index) => {
              const artwork = product.productArtworks?.find(
                (layer) =>
                  layer.type === "bundle-product" &&
                  layer.memberCode === member.code,
              );
              const image =
                (Array.isArray(product.productArtworks) && !artwork) ||
                artwork?.hidden ||
                member.showImage === false
                  ? undefined
                  : artwork && !artwork.usesPrimaryImage
                    ? artwork.image
                    : (index === 0 &&
                        product.showImage !== false &&
                        product.image) ||
                      member.image ||
                      member.localImage ||
                      member.imageUrl;
              return {
                code: member.code,
                name: member.name,
                image,
                url: member.url,
              };
            })
          : undefined),
    }),
  };
}

type BannerOfferEntry = {
  offer: BannerProduct;
  placement?: BannerOfferPlacement;
};
const blankOfferPlacement: BannerOfferPlacement = {
  bannerOfferPlacement: undefined,
  bannerPhotoPlacement: undefined,
  bannerCopyPlacement: undefined,
  bannerPricePlacement: undefined,
  bannerDetailsPlacement: undefined,
  bannerSavingsPlacement: undefined,
};

export function bannerOfferPlacement(
  artwork: Partial<Artwork>,
): BannerOfferPlacement {
  return Object.fromEntries(
    Object.keys(blankOfferPlacement).map((key) => [
      key,
      artwork[key as keyof BannerOfferPlacement],
    ]),
  );
}

export function bannerOffers(artwork: Artwork): BannerOfferEntry[] {
  const banner = artwork.productBanner;
  if (!banner?.offer) return [];
  return [
    { offer: banner.offer, placement: bannerOfferPlacement(artwork) },
    ...(banner.additionalOffers ?? []),
  ];
}

// Removing an offer from a banner only removes its placement. Keep a
// reusable copy for products that never occupied a regular grid slot.
export function rememberRemovedBannerOffers(campaign: Campaign, before: Artwork, after?: Artwork) {
  const remaining = new Set(after ? bannerOffers(after).map(({ offer }) => offer.code) : []);
  const removed = bannerOffers(before).filter(({ offer }) => !remaining.has(offer.code));
  if (!removed.length) return;
  const previous = new Map((campaign.removedBannerOffers ?? []).map(offer => [offer.code, offer]));
  for (const { offer } of removed) {
    previous.delete(offer.code);
    previous.set(offer.code, offer);
  }
  campaign.removedBannerOffers = [...previous.values()];
}

export function bannerOfferChanges(
  artwork: Artwork,
  entries: BannerOfferEntry[],
): Partial<Artwork> {
  const [first, ...additional] = entries;
  return {
    ...blankOfferPlacement,
    ...first?.placement,
    bannerSavingsOffset:
      first?.offer.code === artwork.productBanner?.offer?.code
        ? artwork.bannerSavingsOffset
        : undefined,
    productBanner: {
      ...artwork.productBanner,
      layout:
        artwork.productBanner?.layout === "image-right"
          ? "image-right"
          : "image-left",
      manualOffer: true,
      offer: first?.offer,
      additionalOffers: additional.length ? additional : undefined,
    },
  };
}

/** Apply opacity only to the banner fill, leaving products and prices opaque. */
export function bannerFillStyle(artwork: Artwork) {
  const { backgroundColor, bannerGradient, bannerFillOpacity } = artwork;
  if (!bannerGradient && bannerFillOpacity == null)
    return backgroundColor || "transparent";
  function tint(value?: string) {
    if (!value || !/^#[a-f0-9]{6}(?:[a-f0-9]{2})?$/i.test(value)) return "transparent";
    const alpha = parseInt(value.slice(7) || "ff", 16);
    return value.slice(0, 7) + Math.round(alpha * bounded(bannerFillOpacity ?? 1, 0, 1)).toString(16).padStart(2, "0");
  }
  return bannerGradient
    ? `linear-gradient(${bounded(bannerGradient.angle, 0, 360)}deg, ${tint(backgroundColor)}, ${tint(bannerGradient.endColor)})`
    : tint(backgroundColor);
}

/** The overlay stays in its own clipped layer, including in PDF export. */
export function bannerImageOverlayStyle(
  overlay: Artwork["bannerOverlay"],
): CSSProperties {
  if (!overlay) return {};
  return {
    opacity: bounded(overlay.opacity ?? 0.4, 0, 1),
    ...(overlay.type === "color"
      ? { backgroundColor: overlay.color || "#000000" }
      : {}),
    ...(overlay.type === "gradient"
      ? {
          backgroundImage: `linear-gradient(${bounded(overlay.angle ?? 180, 0, 360)}deg, ${overlay.color || "#000000"}, ${overlay.endColor || "#00000000"})`,
        }
      : {}),
  };
}

/** Only intentional banners affect layout. Ordinary page artwork stays free. */
export function pageBannerInset(
  campaign: Partial<Campaign>,
  pageKey: string | number,
): number {
  const ratio = resolveBrochureFormat(campaign).ratio;
  return Math.min(
    85,
    Math.max(
      0,
      ...(campaign.pageArtworks?.[pageKey] || []).flatMap((artwork) => {
        if (
          artwork.layoutRole !== "banner" ||
          (artwork.productBanner && !productBannerHasContent(artwork)) ||
          (artwork.referenceSource === CAMPAIGN_DATE_LAYER && artwork.y > 15) ||
          artwork.hidden ||
          artwork.opacity === 0 ||
          !(artwork.width > 0 && (artwork.height || 0) > 0)
        )
          return [];
        const angle = ((artwork.rotation || 0) * Math.PI) / 180;
        const height = artwork.height!;
        const rotatedHeight =
          Math.abs(height * Math.cos(angle)) +
          Math.abs(artwork.width * ratio * Math.sin(angle));
        const bottom = artwork.y + height / 2 + rotatedHeight / 2;
        return Number.isFinite(bottom) ? [bounded(bottom + 1.2, 0, 85)] : [];
      }),
    ),
  );
}

/** Compress an existing cover composition beneath a banner, preserving its
 * relative rows. Call only for automatically positioned product frames. */
export function fitCoverBelowBanners<T extends Box>(
  placement: T,
  campaign: Partial<Campaign>,
  pageKey: string | number = "cover",
  originalTop = 25,
  contentBottom = 95,
): T {
  const top = Math.max(originalTop, pageBannerInset(campaign, pageKey));
  if (top <= originalTop || contentBottom <= originalTop) return placement;
  const scale = (contentBottom - top) / (contentBottom - originalTop);
  return {
    ...placement,
    y: top + (placement.y - originalTop) * scale,
    height: placement.height * scale,
  };
}

export function pageBannerProductStyle(
  campaign: Partial<Campaign>,
  pageKey: string | number,
  originalTop = 3,
) {
  const inset = pageBannerInset(campaign, pageKey);
  return inset > originalTop ? { top: `${inset}%` } : {};
}

export function createPageBanner(
  kind: PageBannerKind,
  campaign: Partial<Campaign>,
  pageKey: string,
  options: { id: string; text?: string; image?: string; name?: string },
): Artwork {
  const pageKind =
    pageKey === "cover" || pageKey === "stores" || pageKey === "back"
      ? pageKey
      : "product";
  const pageIndex = /^product-(\d+)$/.exec(pageKey)?.[1];
  const ink = resolvedPageAppearance(
    campaign,
    pageKind,
    pageIndex == null ? undefined : { index: Number(pageIndex) },
  ).textColor;
  const previous = pageBannerInset(campaign, pageKey);
  const height = kind === "image" ? 25 : 7;
  return {
    id: options.id,
    layoutRole: "banner",
    type: kind === "image" ? "image" : "text",
    name: options.name || (kind === "image" ? "Image banner" : "Page banner"),
    x: kind === "image" ? 0 : 1,
    y: bounded(previous ? previous : kind === "image" ? 0 : 1, 0, 85 - height),
    width: kind === "image" ? 100 : 98,
    height,
    ...(options.image ? { image: options.image } : {}),
    imageFit: "cover",
    ...(options.text != null ? { text: options.text } : {}),
    color: kind === "color" ? "#ffffff" : ink,
    backgroundColor: kind === "color" ? "#ff3b1f" : TRANSPARENT_BANNER_COLOR,
    fontFamily:
      campaign.brochurePresetId === "neptun-black-friday" ||
      campaign.brochureReferenceDesign === "black-friday"
        ? "Cera Pro"
        : "SkolaSans",
    fontSize: 2.4,
    fontWeight: 700,
    textAlign: "left",
    textVerticalAlign: "center",
    padding: 1.2,
    lineHeight: 1.12,
    zIndex: 6,
  };
}

export function createProductBanner(
  campaign: Campaign,
  pageKey: string,
  id: string,
  product: Product,
): Artwork {
  const banner = createPageBanner("image", campaign, pageKey, {
    id,
    name: product.name,
  });
  return {
    ...banner,
    height: 16,
    y: productBannerY(campaign, pageKey, 16),
    color: "#ffffff",
    productBanner: {
      layout: "image-left",
      offer: bannerProductOffer(
        product,
        campaign.brochureWorkflowVersion === 1,
      ),
    },
  };
}

export function importProductBanners(
  campaign: Campaign,
  products: Product[],
  { replace = false, packedTvPages = false } = {},
) {
  if (!products.length && (!replace || !campaign.pageArtworks)) return;
  const artworks = (campaign.pageArtworks ??= {});
  const idFor = (product: Product) =>
    `excel-banner:${product.brochurePage}:${product.code}`;
  const imported = new Set(products.map(idFor));
  if (replace) {
    for (const [pageKey, layers] of Object.entries(artworks)) {
      artworks[pageKey] = layers.flatMap((layer) => {
        if (
          !layer.productBanner ||
          layer.productBanner.manualOffer ||
          !layer.id.startsWith("excel-banner:") ||
          imported.has(layer.id)
        )
          return [layer];
        if (!layer.image) return [];
        return [
          { ...layer, productBanner: { layout: layer.productBanner.layout } },
        ];
      });
    }
  }
  for (const product of products) {
    const page = product.brochurePage ?? 1;
    const pageKey =
      page === 1
        ? "cover"
        : `product-${page - 2 - Number(packedTvPages && page > 2)}`;
    const id = idFor(product);
    const existing = Object.values(artworks)
      .flat()
      .find((layer) => layer.id === id);
    if (existing?.productBanner) {
      // Keep the page and art chosen in the editor when refreshing a worksheet.
      if (
        !existing.productBanner.manualOffer &&
        (replace || existing.productBanner.offer)
      ) {
        const offer = bannerProductOffer(
          product,
          campaign.brochureWorkflowVersion === 1,
        );
        existing.productBanner.offer = {
          ...offer,
          bannerDisplayName: existing.productBanner.offer?.bannerDisplayName,
          brochureSavingsManual: existing.productBanner.offer?.brochureSavingsManual ?? offer.brochureSavingsManual,
          brochureColorSwatches: existing.productBanner.offer?.brochureColorSwatches ?? offer.brochureColorSwatches,
          hideColors: existing.productBanner.offer?.hideColors ?? offer.hideColors,
          image: existing.productBanner.offer?.image || offer.image,
        };
      }
      continue;
    }
    (artworks[pageKey] ??= []).push(
      createProductBanner(campaign, pageKey, id, product),
    );
  }
}

function productBannerY(campaign: Campaign, pageKey: string, height: number) {
  const heading =
    pageKey === "cover"
      ? Math.min(
          ...(campaign.brochureWorkflowVersion === 1 ? [30] : []),
          ...coverProductPlacements(
            campaign,
            Math.max(1, coverProducts(campaign).length),
          ).map(({ y }) => y),
        )
      : blackCollectionHeadingInset(campaign, pageKey);
  return Math.min(
    Math.max(heading, pageBannerInset(campaign, pageKey)),
    Math.max(0, 85 - height),
  );
}

export function moveProductBanner(
  campaign: Campaign,
  from: string,
  to: string,
  id: string,
) {
  const layers = campaign.pageArtworks?.[from];
  const banner = layers?.find(
    (layer) =>
      layer.id === id && (layer.layoutRole === "banner" || layer.productBanner),
  );
  if (!banner || !campaign.pageArtworks || from === to) return;
  const y = productBannerY(campaign, to, banner.height || 16);
  campaign.pageArtworks[from] = layers!.filter((layer) => layer.id !== id);
  const placed =
    campaign.brochureWorkflowVersion === 1
      ? {
          ...banner,
          x: Math.max(0, Math.min(banner.x, 100 - Math.min(banner.width, 100))),
          width: Math.min(100, banner.width),
          y,
        }
      : { ...banner, y };
  (campaign.pageArtworks[to] ??= []).push(placed);
}
