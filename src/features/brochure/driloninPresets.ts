import type {
  Artwork,
  Box,
  BrochurePresetDefinition,
  Campaign,
  Gradient,
} from "../../domain/models";
import { productDesignSchema } from "../settings/settings.schema";
import { CAMPAIGN_DATE_LAYER, formatDates } from "./brochureDates";
import { DEFAULT_BROCHURE_FORMAT } from "./brochureFormat";
import source from "./driloninPresets.json";

interface DriloninPageDesign {
  layout: string;
  top: number;
  bottom: number;
  backgroundImage?: string;
}

interface DriloninDesign {
  name: string;
  backColor?: string;
  coverColor: string;
  coverBackground?: string;
  coverGradient?: Gradient;
  productColor: string;
  productBackground?: string;
  storesColor?: string;
  storesBackground?: string;
  coverSlots: Box[];
  pages: DriloninPageDesign[];
  pageArtworks: Record<string, Artwork[]>;
  storesElementPlacements?: Record<string, Box>;
  storesHeadingRibbonColor?: string;
  storesHeadingTextColor?: string;
  storesHeadingFontSize?: number;
}

const designs = source as Record<keyof typeof source, DriloninDesign>;
const monthlyCoverAwards: Artwork = {
  id: "drilonin-shtator-awards",
  type: "image",
  name: "BestBuy and QUDAL awards",
  image: "/brochure-presets/drilonin/shtator/bestbuy-qudal.webp",
  x: 78.59,
  y: 92.78,
  width: 15.91,
  zIndex: 6,
};
const originalArtworks = new Map(
  Object.values(designs)
    .flatMap((design) => Object.values(design.pageArtworks).flat())
    .map((artwork) => [artwork.id, artwork]),
);
const editions = [
  {
    key: "shtator",
    id: "neptun-broshuramujore-shtator",
    description: "3–2–3 TV pages",
  },
  {
    key: "eday",
    id: "neptun-broshura-online",
    description: "E-day · two cover offers",
  },
  {
    key: "gusht",
    id: "neptun-broshura-bg-gusht",
    description: "UUU · light interiors",
  },
] as const;

function editionKey(campaign: Partial<Campaign>) {
  return editions.find(
    ({ key }) => campaign.brochureReferenceDesign === `drilonin-${key}`,
  )?.key;
}

export function driloninDesign(campaign: Partial<Campaign>) {
  const key = editionKey(campaign);
  return key ? designs[key] : undefined;
}

export function driloninCoverPhoto(campaign: Partial<Campaign>) {
  return campaign.pageArtworks?.cover?.find(
    (artwork) =>
      artwork.id === `${campaign.brochureReferenceDesign}-cover-photo`,
  );
}

export const MONTHLY_COVER_MESSAGE_ID = "drilonin-shtator-headline";

export function setMonthlyCoverMessage(campaign: Campaign, text: string) {
  const existing = campaign.pageArtworks?.cover?.find(
    ({ id }) => id === MONTHLY_COVER_MESSAGE_ID,
  );
  if (existing) {
    existing.text = text;
    delete existing.textRuns;
    return;
  }
  if (!text.trim()) return;
  const template = designs.shtator.pageArtworks.cover!.find(
    ({ id }) => id === MONTHLY_COVER_MESSAGE_ID,
  )!;
  campaign.pageArtworks ||= {};
  campaign.pageArtworks.cover ||= [];
  campaign.pageArtworks.cover.push({ ...template, text });
}

export function monthlyCoverArtwork(campaign: Partial<Campaign>) {
  if (campaign.brochureReferenceDesign !== "drilonin-shtator") return undefined;
  return (
    driloninCoverPhoto(campaign) ??
    campaign.pageArtworks?.cover?.find(({ id }) => id === "cover-lifestyle")
  );
}

export function monthlyCoverPhotoTemplate() {
  return designs.shtator.pageArtworks.cover!.find(
    ({ id }) => id === "drilonin-shtator-cover-photo",
  )!;
}

export function isDriloninArtwork(artwork: Artwork) {
  return artwork.id.startsWith("drilonin-");
}

export function driloninPaymentArtwork(artwork: Artwork): Artwork {
  if (artwork.textRuns || !artwork.text) return artwork;
  const emphasis = ["drilonin-shtator-payment", "drilonin-gusht-payment"].includes(artwork.id)
    ? /(12 këste|0% interes\.)/gi
    : artwork.id === "drilonin-eday-payment"
      ? /(kufizuar\.|12 këste me 0% interes)/gi
      : null;
  if (!emphasis) return artwork;
  const parts = artwork.text.split(emphasis);
  return parts.length <= 1 ? artwork : {
    ...artwork,
    ...(artwork.id === "drilonin-gusht-payment" && artwork.fontWeight === 700
      ? { fontWeight: 400 }
      : {}),
    textRuns: parts.flatMap((text, index) => text ? [{
      text,
      fontScale: 1,
      ...(index % 2 ? { fontWeight: 900 } : {}),
    }] : []),
  };
}

export function driloninCoverArtwork(artwork: Artwork): Artwork {
  const original = originalArtworks.get(artwork.id);
  if (artwork.id === MONTHLY_COVER_MESSAGE_ID && original &&
    artwork.fontFamily === "Cera Pro" && artwork.fontWeight === 900 &&
    artwork.fontStyle === "italic") {
    return { ...artwork, fontFamily: original.fontFamily, fontWeight: original.fontWeight };
  }
  if (artwork.id === "drilonin-eday-online" && artwork.fontFamily === "Cera Pro" &&
    artwork.fontWeight === 700 && artwork.textRuns?.some(({ text, fontWeight }) =>
      text === "ONLINE" && fontWeight == null,
    )) {
    return { ...artwork, textRuns: artwork.textRuns.map((run) =>
      run.text === "ONLINE" && run.fontWeight == null ? { ...run, fontWeight: 900 } : run,
    ) };
  }
  if (artwork.id === "drilonin-gusht-date-band" && original && artwork.type === "shape" &&
    artwork.fill === original.fill && artwork.shapePath === original.shapePath &&
    artwork.x === original.x && artwork.width === original.width) {
    return { ...artwork, type: "overlay", color: artwork.fill, width: 98, fade: "right" };
  }
  return driloninPaymentArtwork(artwork);
}

function centerCategoryTitle(artwork: Artwork, original?: Artwork) {
  const number = /^drilonin-gusht-category-(\d+)$/.exec(artwork.id)?.[1];
  const ribbon = number && originalArtworks.get(`drilonin-gusht-category-ribbon-${number}`);
  if (!ribbon || !original || artwork.x !== original.x || artwork.width !== original.width ||
    artwork.textAlign !== original.textAlign) return artwork;
  return { ...artwork, x: ribbon.x, width: ribbon.width, textAlign: "center" as const };
}

function isSamplePromotion({ id }: Artwork) {
  return /^drilonin-(?:eday-(?:scooter|cycling)-banner|shtator-(?:electrolux|tefal|philips)(?:-|$))/.test(id);
}

function isAutomaticInteriorDate({ id }: Artwork) {
  return /^drilonin-shtator-inside-date-\d+$/.test(id);
}

function inheritedMonthlyDate(artwork: Artwork) {
  if (artwork.referenceSource === CAMPAIGN_DATE_LAYER) return false;
  if (/^drilonin-shtator-(?:inside-)?badge(?:-\d+)?$/.test(artwork.id))
    return !artwork.image || /\/shtator\/autumn-badge\.webp(?:[?#]|$)/.test(artwork.image);
  return artwork.id === "drilonin-shtator-date" ||
    (isAutomaticInteriorDate(artwork) &&
      (artwork.rotation === -11 || artwork.referenceSource === "campaign-validity"));
}

/** Older snapshots can contain the seasonal art and its rotated date. */
export function withoutInheritedMonthlyDates(campaign: Campaign): Campaign {
  const pages = Object.entries(campaign.pageArtworks || {});
  if (!pages.some(([, layers]) => layers.some(inheritedMonthlyDate)))
    return campaign;
  return {
    ...campaign,
    pageArtworks: Object.fromEntries(
      pages.map(([key, layers]) => [key, layers.filter((layer) => !inheritedMonthlyDate(layer))]),
    ),
  };
}

export function isDriloninAppleArtwork({ id }: Artwork) {
  return /^drilonin-gusht-apple-\d+$/.test(id);
}

/** Previously seeded examples can still be used if someone edited or enabled them. */
export function driloninProductArtworks(
  campaign: Partial<Campaign>,
  pageKey: string,
  hasApplePageMark: boolean,
) {
  return (campaign.pageArtworks?.[pageKey] ?? []).flatMap((artwork) => {
    if (inheritedMonthlyDate(artwork)) return [];
    const original = originalArtworks.get(artwork.id);
    if (original && isAutomaticInteriorDate(artwork)) {
      const { referenceSource: _source, text: originalText, ...design } = original;
      const { referenceSource: _savedSource, text, ...savedDesign } = artwork;
      const dates = formatDates(campaign.startDate, campaign.endDate || campaign.startDate, false, true);
      if (
        (text === originalText || text === dates) &&
        Object.keys(design).length === Object.keys(savedDesign).length &&
        Object.entries(design).every(([key, value]) => value === savedDesign[key as keyof typeof savedDesign])
      ) return [];
    }
    const replacedCategory =
      hasApplePageMark && /^drilonin-gusht-category-(?:ribbon-)?\d+$/.test(artwork.id);
    if (
      (isSamplePromotion(artwork) || isDriloninAppleArtwork(artwork) || replacedCategory) &&
      original &&
      Object.keys(original).length === Object.keys(artwork).length &&
      Object.entries(original).every(
        ([key, value]) => value === artwork[key as keyof Artwork],
      )
    )
      return [];
    if (
      hasApplePageMark &&
      original?.x === artwork.x &&
      original.y === artwork.y &&
      /^drilonin-(?:shtator-inside-date|eday-inside-mark)-\d+$/.test(artwork.id)
    )
      return [{ ...artwork, x: 23 }];
    return [centerCategoryTitle(artwork, original)];
  });
}

/** Campaign dates are copied into the editable source layers when applying a design. */
export function setDriloninValidity(campaign: Campaign) {
  if (!driloninDesign(campaign) || !campaign.startDate) return;
  const dates = formatDates(
    campaign.startDate,
    campaign.endDate || campaign.startDate,
    false,
    true,
  );
  for (const layers of Object.values(campaign.pageArtworks || {})) {
    for (const layer of layers) {
      if (layer.referenceSource !== "campaign-validity") continue;
      const prefix =
        campaign.brochureReferenceDesign === "drilonin-eday"
          ? "Vetëm më "
          : campaign.brochureReferenceDesign === "drilonin-gusht"
            ? "Vlen "
            : "";
      layer.text = prefix + dates;
      if (layer.textRuns?.[1]) layer.textRuns[1].text = dates;
      delete layer.referenceSource;
    }
  }
}

export const driloninBrochurePresets: (BrochurePresetDefinition & {
  builtin: true;
  description: string;
})[] = editions.map(({ key, id, description }) => {
  const source = designs[key];
  const large = key === "shtator";
  const photo = { automaticTvSizing: true };
  const productDesign = productDesignSchema.parse({
    photo,
    details: { placement: "bottom", fill: "automatic" },
    grid: {
      mode: "custom",
      horizontal: large ? 1.7 : 2.1,
      vertical: 3.2,
      content: 0.9,
    },
  });
  const coverInk = key === "eday" ? "#174276" : "#ffffff";
  const monthlyGradient = key === "shtator" ? source.coverGradient : undefined;
  const productInk = large ? "#ffffff" : key === "eday" ? "#174276" : "#231f20";
  const priceStyle = large ? "current" : "card";
  return {
    id,
    name: source.name,
    description,
    builtin: true,
    design: {
      brochureReferenceDesign: `drilonin-${key}`,
      brochureVisualStyle: "current",
      brochureFormat: DEFAULT_BROCHURE_FORMAT,
      coverTemplate: "blueClean",
      coverProductLayout: large ? "bottom-row" : "pair",
      ...(large && {
        coverProductLayoutManual: true,
        coverElementPlacements: { band: { x: 0, y: 30.44, width: 100 } },
      }),
      coverBackgroundColor: source.coverColor,
      coverBackgroundImage: monthlyGradient ? "" : source.coverBackground || "",
      coverBackgroundGradient: source.coverGradient || null,
      productBackgroundColor: source.productColor,
      productBackgroundImage: monthlyGradient ? "" : source.productBackground || "",
      productBackgroundGradient: monthlyGradient || null,
      storesBackgroundColor: source.storesColor || source.productColor,
      storesBackgroundImage: monthlyGradient ? "" : source.storesBackground || "",
      storesBackgroundGradient: monthlyGradient || null,
      layout: large ? "grid9" : "duo4",
      autoProductLayout: true,
      productDesign,
      offerStyle: priceStyle,
      showCoverLogo: false,
      showCoverHeadline: false,
      showCoverMessage: false,
      showCoverBand: large,
      showCoverGradient: false,
      brochureFooter: { style: "reference", visible: false },
      includeBackCover: Boolean(source.pageArtworks.back?.length),
      ...(source.backColor
        ? {
            backBackgroundColor: source.backColor,
            backBackgroundGradient: source.coverGradient || null,
            backBackgroundImage: "",
          }
        : {}),
      brandAssets: {
        storesHajde: `/brochure-presets/october/hajde${large ? "-white" : ""}.svg`,
        balfin: `/brochure-presets/october/balfin${large ? "-white" : ""}.svg`,
        service: `/brochure-presets/october/service${large ? "-white" : ""}.svg`,
      },
      includeStoresPage: true,
      includeStoresFooter: false,
      storesDisplayVersion: 1,
      showOnlineStore: true,
      showInteriorFooter: !large,
      showFooterPageNumber: !large,
      pageDecorationDefaults: {
        showHeader: false,
        showOnlineLogo: false,
        showFooterLine: !large,
        showFooterLogo: !large,
        footerLineColor: "#174276",
      },
      pageAppearances: {
        cover: { priceStyle, textColor: coverInk, brandColor: coverInk },
        product: {
          priceStyle,
          textColor: productInk,
          brandColor: large ? "#ffffff" : key === "gusht" ? "#343534" : "#174276",
        },
      },
      pageArtworks: Object.fromEntries(
        Object.entries(source.pageArtworks).map(([page, artworks]) => [
          page,
          (large && page === "cover" ? [...artworks, monthlyCoverAwards] : artworks)
            .filter(
              (artwork) =>
                !isSamplePromotion(artwork) &&
                !isDriloninAppleArtwork(artwork) &&
                !inheritedMonthlyDate(artwork) &&
                !isAutomaticInteriorDate(artwork),
            )
            .map((artwork) => page === "cover"
              ? driloninCoverArtwork(artwork)
              : centerCategoryTitle(artwork, originalArtworks.get(artwork.id))),
        ]),
      ),
      ...(source.storesElementPlacements
        ? {
            storesElementPlacements: source.storesElementPlacements,
            storesHeadingFontSize: source.storesHeadingFontSize,
            storesHeadingRibbonColor: source.storesHeadingRibbonColor,
            storesHeadingTextColor: source.storesHeadingTextColor,
          }
        : {}),
    },
  };
});
