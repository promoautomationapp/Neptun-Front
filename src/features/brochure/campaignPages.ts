import type { Campaign, Product, JsonValue } from "../../domain/models";
import {
  automaticProductLayout,
  layoutCapacity,
  productPageChunk,
  productPageLayout,
  templatePageIndex,
} from "./brochureLayout";
import { isBlackFridayBrochure } from "./blackFridayDesign";
import { driloninDesign } from "./driloninPresets";
import { remapBrochurePageElements } from "./brochureRotation";
import { isTelevision } from "./tvSpecs";
import {
  brochureColorVariantCampaign,
  materializeCampaignColorVariants,
} from "./campaignColorVariants";

export interface BrochurePage {
  index: number;
  layout: string;
  image: string;
  backgroundColor: string;
  backgroundImage: string;
  backgroundGradient: Campaign["coverBackgroundGradient"];
  showFooter: boolean;
  showFooterPageNumber: boolean;
  spacing: Record<string, JsonValue> | null;
  title: string;
  products: Product[];
  fitProductRows?: boolean;
}

export function isFeaturedProductCollection(campaign: Campaign) {
  return campaign.brochurePresetId
    ? campaign.brochurePresetId === "neptun-current"
    : campaign.brochureVisualStyle !== "october" &&
        campaign.showCoverBand !== true &&
        campaign.brochureFooter?.style === "reference";
}

export function coverProducts(campaign: Campaign) {
  campaign = brochureColorVariantCampaign(campaign);
  const products = campaign?.products || [];
  // Use a small default cover selection, while retaining every product that
  // the user explicitly assigned to the cover.
  const october =
    campaign.brochureVisualStyle === "october" ||
    campaign.brochurePresetId === "neptun-october";
  const limit =
    driloninDesign(campaign)?.coverSlots.length ??
    (october || campaign.showCoverBand === true ? 2 : 3);
  if (products.some((product) => Number.isInteger(product.brochurePage)))
    return products.filter((product) => product.brochurePage === 1);
  const chosenCodes = [
    ...new Set((campaign?.coverProductCodes || []).map(String)),
  ];
  const byCode = new Map(
    products.map((product) => [String(product.code), product]),
  );
  const chosen = chosenCodes.flatMap((code) => {
    const product = byCode.get(code);
    return product ? [product] : [];
  });
  return chosen.length ? chosen : products.slice(0, limit);
}

/** Fit the two opening TV groups on one monthly page. The original worksheet
 * positions stay in excelSource, and all other groups keep their order. */
export function packMonthlyTvPage(campaign: Campaign, products: Product[]) {
  if (
    campaign.brochureReferenceDesign !== "drilonin-shtator" ||
    !automaticProductLayout(campaign, 0) ||
    !automaticProductLayout(campaign, 1)
  )
    return products;
  const first = products.filter((product) => product.brochurePage === 2);
  const second = products.filter((product) => product.brochurePage === 3);
  if (
    first.length === 0 ||
    second.length === 0 ||
    first.length + second.length !== layoutCapacity("tv8") ||
    ![...first, ...second].every(
      (product) =>
        isTelevision(product) &&
        !product.bundleProducts?.length &&
        !product.brochureCardSize,
    )
  )
    return products;
  let order = 0;
  return products.map((product) => {
    const page = product.brochurePage;
    if (!page || page < 2) return product;
    if (page <= 3)
      return { ...product, brochurePage: 2, brochureOrder: ++order };
    return { ...product, brochurePage: page - 1 };
  });
}

export function fittedReferenceLayout(products: Product[], preferred = "") {
  const count = products.length;
  if (count === 2) return "pair2";
  if (count <= 3) return "feature3";
  if (count === 4) return "duo4";
  if (count <= 6) return preferred === "grid6" ? preferred : "grid6portrait";
  if (count === 7) return products.every(isTelevision) ? "tv7" : "grid7";
  if (count === 8) return products.every(isTelevision) ? "tv8" : "balanced8";
  return count <= 9 ? "grid9" : "grid12";
}

function buildPages(campaign: Campaign) {
  campaign = brochureColorVariantCampaign(campaign);
  const pages: BrochurePage[] = [];
  const sourceIndexes: number[] = [];
  // Older snapshots inherited the former footer default. In the featured
  // collection, a page-level choice is the explicit opt-in to restore it.
  const featuredCollection = isFeaturedProductCollection(campaign);
  const reference = driloninDesign(campaign);
  const preserveAssignedComposition =
    campaign.brochurePresetId === "neptun-black-friday" ||
    campaign.brochureReferenceDesign === "black-friday" ||
    campaign.brochurePresetId === "neptun-black-collection" ||
    campaign.brochureReferenceDesign === "black-collection" ||
    Boolean(reference);
  const appendPage = (
    products: Product[],
    layout: string,
    title: string,
    sourceIndex = pages.length,
  ) => {
    const index = pages.length;
    const config = campaign.pages?.[sourceIndex] || {};
    const referencePage = reference?.pages[templatePageIndex(campaign, sourceIndex)];
    const useSourceBackground =
      !config.backgroundColor &&
      !config.backgroundGradient &&
      config.backgroundImage === undefined &&
      campaign.productBackgroundImage === reference?.productBackground;
    const fitProductRows =
      Boolean(reference) &&
      !config.layout &&
      campaign.autoProductLayout !== false &&
      products.length > 0 &&
      products.every(
        (product) =>
          !product.brochureCardSize && (product.bundleProducts?.length || 0) < 3,
      );
    if (campaign.brochureWorkflowVersion === 1 && products.length === 6) {
      layout = "grid6portrait";
    }
    sourceIndexes.push(sourceIndex);
    pages.push({
      index,
      layout:
        fitProductRows
          ? fittedReferenceLayout(products, layout)
          : products.length === 2 && !config.layout && !referencePage
            ? "pair2"
            : layout,
      image: config.image || "",
      backgroundColor: config.backgroundColor || "",
      backgroundGradient: config.backgroundGradient || null,
      backgroundImage:
        config.backgroundImage ||
        (useSourceBackground ? referencePage?.backgroundImage : "") ||
        "",
      showFooter:
        config.showFooter ??
        (featuredCollection ? false : (campaign.showInteriorFooter ?? false)),
      showFooterPageNumber:
        config.showFooterPageNumber ??
        (featuredCollection ? false : (campaign.showFooterPageNumber ?? false)),
      spacing: config.spacing || null,
      title,
      products,
      ...(fitProductRows ? { fitProductRows } : {}),
    });
  };
  const appendChunks = (products: Product[], sourceIndex?: number) => {
    for (let offset = 0; offset < products.length;) {
      // A saved page owns its background and explicit layout. When an
      // automatic group overflows, keep those settings with its chunks.
      const pageCampaign =
        sourceIndex !== undefined
          ? {
              ...campaign,
              pages: {
                [pages.length]: campaign.pages?.[sourceIndex] || {},
              },
            }
          : campaign;
      const chunk = productPageChunk(
        pageCampaign,
        products.slice(offset),
        pages.length,
      );
      appendPage(
        chunk.products,
        chunk.layout,
        `Page ${pages.length + 2}`,
        sourceIndex,
      );
      offset += chunk.products.length;
    }
  };
  const positioned = (campaign.products || []).filter((product) =>
    Number.isInteger(product.brochurePage),
  );
  const lastBannerPage = Math.max(
    1,
    ...Object.entries(campaign.pages || {}).flatMap(([key, page]) => {
      const index = Number(key);
      return page.keepEmpty && Number.isInteger(index) && index >= 0 && index <= 997
        ? [index + 2]
        : [];
    }),
    ...Object.entries(campaign.pageArtworks || {}).flatMap(([key, layers]) => {
      const match = /^product-(\d+)$/.exec(key);
      return match && Number(match[1]) <= 997 && layers.some((artwork) => artwork.productBanner)
        ? [Number(match[1]) + 2]
        : [];
    }),
  );
  if (positioned.length) {
    const visibleCoverCodes = new Set(
      coverProducts(campaign).map((product) => String(product.code)),
    );
    // An older saved campaign may assign three products to page one while
    // the middle cover band is shown. Include the extra offer at the start
    // of page two so that its existing page background remains attached.
    const overflowCover = campaign.products.filter(
      (product) =>
        product.brochurePage === 1 &&
        !visibleCoverCodes.has(String(product.code)),
    );
    const maxPage = Math.max(
      overflowCover.length ? 2 : 1,
      lastBannerPage,
      ...positioned.map((product) => product.brochurePage ?? 1),
    );
    for (let number = 2; number <= maxPage; number++) {
      const products = [
        ...(number === 2 ? overflowCover : []),
        ...campaign.products.filter(
          (product) => product.brochurePage === number,
        ),
      ];
      if (
        products.length &&
        !preserveAssignedComposition &&
        ((number === 2 && overflowCover.length > 0) ||
          campaign.autoProductLayout === true ||
          products.some((product) => product.brochureCardSize))
      )
        appendChunks(products, number - 2);
      else {
        // Preserve the imported page membership and layout of older designs.
        const fallback =
          products.length <= 4
            ? "grid4"
            : products.length <= 6
              ? "grid6"
              : products.length <= 8
                ? "classic8"
                : products.length <= 9
                  ? "grid9"
                  : "grid12";
        appendPage(
          products,
          campaign.pages?.[number - 2]?.layout ||
            (reference
              ? productPageLayout(campaign, products, number - 2)
              : preserveAssignedComposition
                ? products.length <= 2
                  ? "pair2"
                  : products.length <= 4
                    ? "duo4"
                    : products.length <= 6
                      ? "grid6portrait"
                      : fallback
                : campaign.layout || fallback),
          `Page ${number}`,
          number - 2,
        );
      }
    }
    appendChunks(
      campaign.products.filter(
        (product) => !Number.isInteger(product.brochurePage),
      ),
    );
    return { pages, sourceIndexes };
  }
  const onCover = new Set(
    coverProducts(campaign).map((product) => String(product.code)),
  );
  appendChunks(
    campaign.products.filter((product) => !onCover.has(String(product.code))),
  );
  while (pages.length < lastBannerPage - 1)
    appendPage([], productPageLayout(campaign, [], pages.length), `Page ${pages.length + 2}`);
  return { pages, sourceIndexes };
}

export function splitPages(campaign: Campaign) {
  return buildPages(campaign).pages;
}

export function productPageConfiguration(campaign: Campaign, pageIndex: number) {
  const { pages, sourceIndexes } = buildPages(campaign);
  const page = pages[pageIndex];
  if (!page) return;
  return { page, config: campaign.pages?.[sourceIndexes[pageIndex]!] };
}

// Materialize only after an explicit edit, so loading a saved design is pure.
export function materializeProductPages(campaign: Campaign, force = false) {
  if (!force && campaign.autoProductLayout !== true) return;
  materializeCampaignColorVariants(campaign);
  const covers = coverProducts(campaign);
  const { pages, sourceIndexes } = buildPages(campaign);
  if (
    campaign.products.some((product) => Number.isInteger(product.brochurePage))
  ) {
    const firstTarget = new Map<number, number>();
    sourceIndexes.forEach((source, index) => {
      if (!firstTarget.has(source)) firstTarget.set(source, index);
    });
    const sourceCount = Math.max(
      0,
      ...campaign.products.map((product) => (product.brochurePage || 1) - 1),
    );
    const delta = pages.length - sourceCount;
    const targetIndex = (source: number) =>
      firstTarget.get(source) ??
      (source >= sourceCount ? source + delta : source);
    if (sourceIndexes.some((source, index) => source !== index)) {
      const prior = campaign.pages || {};
      campaign.pages = Object.fromEntries(
        Object.entries(prior)
          .filter(([key]) => !firstTarget.has(Number(key)))
          .map(([key, value]) => [
            Number.isInteger(Number(key)) ? targetIndex(Number(key)) : key,
            value,
          ]),
      );
      pages.forEach((page, index) => {
        const config = prior[sourceIndexes[index]!];
        if (config) campaign.pages![page.index] = { ...config };
      });
      if (campaign.pageArtworks)
        campaign.pageArtworks = Object.fromEntries(
          Object.entries(campaign.pageArtworks).map(([key, value]) => {
            const match = /^product-(\d+)$/.exec(key);
            return [
              match ? `product-${targetIndex(Number(match[1]))}` : key,
              value,
            ];
          }),
        );
      for (const comment of campaign.reviewComments || []) {
        if (!comment.id) continue;
        const index =
          campaign.reviewPagePlacements?.[comment.id] ?? comment.pageIndex;
        if (typeof index !== "number" || index < 1) continue;
        const next = targetIndex(index - 1) + 1;
        if (next !== index) {
          campaign.reviewPagePlacements ||= {};
          campaign.reviewPagePlacements[comment.id] = next;
        }
      }
    }
  }
  covers.forEach((product) => {
    product.brochurePage = 1;
  });
  pages.forEach((page) =>
    page.products.forEach((product, index) => {
      product.brochurePage = page.index + 2;
      product.brochureOrder = index + 1;
    }),
  );
  // Explicit page membership reads cover order from the product array. Keep
  // the chosen order when materializing without moving any interior slots.
  const coverSet = new Set(covers);
  let coverIndex = 0;
  campaign.products = campaign.products.map((product) =>
    coverSet.has(product) ? covers[coverIndex++]! : product,
  );
}

// Selecting a grid is an explicit reflow of this group. Keep every other
// page's composition and shift its configuration/artwork together.
export function applyProductPageLayout(
  campaign: Campaign,
  pageIndex: number,
  layout: string,
) {
  let current = splitPages(campaign);
  if (!current[pageIndex]) return false;
  if (materializeCampaignColorVariants(campaign))
    current = splitPages(campaign);
  const selected = current[pageIndex];
  if (!selected) return false;
  const chunks: Product[][] = [];
  const manual: Partial<Campaign> = { layout, autoProductLayout: false };
  for (let offset = 0; offset < selected.products.length;) {
    const chunk = productPageChunk(
      manual,
      selected.products.slice(offset),
      0,
    ).products;
    chunks.push(chunk);
    offset += chunk.length;
  }
  if (!chunks.length) chunks.push([]);
  const delta = chunks.length - 1;
  const prior = campaign.pages || {};
  campaign.pages = {};
  for (const [key, value] of Object.entries(prior)) {
    const index = Number(key);
    if (!Number.isInteger(index) || index < 0) campaign.pages[key] = value;
    else if (index >= current.length) campaign.pages[index + delta] = value;
  }
  current.forEach((page, index) => {
    if (index === pageIndex) return;
    const target = index > pageIndex ? index + delta : index;
    campaign.pages![target] = { ...prior[index], layout: page.layout };
  });
  chunks.forEach((_, offset) => {
    campaign.pages![pageIndex + offset] = { ...prior[pageIndex], layout };
  });
  if (campaign.pageArtworks && delta) {
    campaign.pageArtworks = Object.fromEntries(
      Object.entries(campaign.pageArtworks).map(([key, value]) => {
        const match = /^product-(\d+)$/.exec(key);
        const index = match ? Number(match[1]) : -1;
        return [index > pageIndex ? `product-${index + delta}` : key, value];
      }),
    );
  }
  if (delta) {
    for (const comment of campaign.reviewComments || []) {
      if (!comment.id) continue;
      const index =
        campaign.reviewPagePlacements?.[comment.id] ?? comment.pageIndex;
      if (typeof index === "number" && index > pageIndex + 1) {
        campaign.reviewPagePlacements ||= {};
        campaign.reviewPagePlacements[comment.id] = index + delta;
      }
    }
  }
  const covers = coverProducts(campaign);
  const ordered = [
    ...current.slice(0, pageIndex).map((page) => page.products),
    ...chunks,
    ...current.slice(pageIndex + 1).map((page) => page.products),
  ];
  covers.forEach((product) => {
    product.brochurePage = 1;
  });
  ordered.forEach((products, index) =>
    products.forEach((product, order) => {
      product.brochurePage = index + 2;
      product.brochureOrder = order + 1;
    }),
  );
  return true;
}

/** Exchange two displayed interior pages as one editor command. */
export function swapProductPages(campaign: Campaign, from: number, to: number) {
  const { pages, sourceIndexes } = buildPages(campaign);
  if (from === to || !pages[from] || !pages[to]) return false;

  const destination = (index: number) => index === from ? to : index === to ? from : index;
  const swapKey = (key: string) => key.replace(/^product-(\d+)(?=-|$)/, (_, value: string) =>
    `product-${destination(Number(value))}`);
  const swapKeys = <T>(record: Record<string, T>) =>
    Object.fromEntries(Object.entries(record).map(([key, value]) => [swapKey(key), value]));

  materializeCampaignColorVariants(campaign);
  const covers = coverProducts(campaign);
  const byCode = new Map(campaign.products.map(product => [product.code, product]));
  const coverSet = new Set(covers.map(product => product.code));
  const prior = campaign.pages ?? {};
  const configs = { ...prior };
  const hasTemplate = Boolean(driloninDesign(campaign)) || isBlackFridayBrochure(campaign);
  let coverIndex = 0;
  // Older brochures may have only implicit page membership and a custom cover order.
  for (const product of covers) byCode.get(product.code)!.brochurePage = 1;
  campaign.products = campaign.products.map(product => coverSet.has(product.code)
    ? byCode.get(covers[coverIndex++]!.code)! : product);
  for (const page of pages) {
    const index = destination(page.index);
    const source = sourceIndexes[page.index]!;
    const config = { ...prior[source] };
    const template = templatePageIndex(campaign, source);
    if (hasTemplate && template !== index) config.templatePageIndex = template;
    else delete config.templatePageIndex;
    if (!page.products.length && index !== page.index) config.keepEmpty = true;
    if (Object.keys(config).length) configs[index] = config;
    else delete configs[index];
    page.products.forEach((offer, order) => {
      const product = byCode.get(offer.code)!;
      if (product.brochurePage !== page.index + 2) product.brochureOrder = order + 1;
      product.brochurePage = index + 2;
    });
  }
  for (const entry of campaign.brochureRecovery ?? []) {
    if (entry.kind === "product" && !entry.restoredAt && entry.pageNumber !== undefined)
      entry.pageNumber = destination(entry.pageNumber - 2) + 2;
  }
  if (campaign.pages || Object.keys(configs).length) campaign.pages = configs;
  if (campaign.pageArtworks) campaign.pageArtworks = swapKeys(campaign.pageArtworks);
  if (campaign.pageAppearances) campaign.pageAppearances = swapKeys(campaign.pageAppearances);
  if (campaign.campaignAssets) campaign.campaignAssets = swapKeys(campaign.campaignAssets);
  if (campaign.brochureElementRotations)
    campaign.brochureElementRotations = remapBrochurePageElements(campaign.brochureElementRotations, swapKey);
  if (campaign.brochureElementOffsets)
    campaign.brochureElementOffsets = remapBrochurePageElements(campaign.brochureElementOffsets, swapKey);
  for (const comment of reviewCommentsForLayout(campaign)) {
    if (!comment.id || typeof comment.pageIndex !== "number") continue;
    const index = destination(comment.pageIndex - 1) + 1;
    if (index !== comment.pageIndex) (campaign.reviewPagePlacements ??= {})[comment.id] = index;
  }
  return true;
}

export function deleteProductPage(campaign: Campaign, pageIndex: number) {
  const { pages, sourceIndexes } = buildPages(campaign);
  if (!pages[pageIndex]) return false;
  const covers = coverProducts(campaign);
  const remaining = pages.filter((page) => page.index !== pageIndex);
  const nextIndex = (index: number) => index - Number(index > pageIndex);
  const shiftKey = (key: string) => {
    const index = /^product-(\d+)$/.exec(key)?.[1];
    if (index === undefined) return key;
    return Number(index) === pageIndex
      ? null
      : `product-${nextIndex(Number(index))}`;
  };
  const shiftPages = <T>(record: Record<string, T>) =>
    Object.fromEntries(
      Object.entries(record).flatMap(([key, value]) => {
        const next = shiftKey(key);
        return next === null ? [] : [[next, value] as const];
      }),
    );
  const prior = campaign.pages;
  campaign.pages = Object.fromEntries(
    remaining.flatMap((page) => {
      const config = prior?.[sourceIndexes[page.index]!];
      return config || page.backgroundImage
        ? [
            [
              nextIndex(page.index),
              {
                ...(page.backgroundImage && {
                  backgroundImage: page.backgroundImage,
                }),
                ...config,
              },
            ],
          ]
        : [];
    }),
  );
  if (campaign.pageArtworks)
    campaign.pageArtworks = shiftPages(campaign.pageArtworks);
  if (campaign.pageAppearances)
    campaign.pageAppearances = shiftPages(campaign.pageAppearances);
  if (campaign.brochureElementRotations)
    campaign.brochureElementRotations = remapBrochurePageElements(campaign.brochureElementRotations, shiftKey);
  if (campaign.brochureElementOffsets)
    campaign.brochureElementOffsets = remapBrochurePageElements(campaign.brochureElementOffsets, shiftKey);
  for (const comment of reviewCommentsForLayout(campaign)) {
    if (
      !comment.id ||
      typeof comment.pageIndex !== "number" ||
      comment.pageIndex < 1
    )
      continue;
    const index = comment.pageIndex - 1;
    const next =
      index === pageIndex
        ? Math.min(index + 1, remaining.length)
        : nextIndex(index) + 1;
    if (next !== comment.pageIndex)
      (campaign.reviewPagePlacements ??= {})[comment.id] = next;
  }
  campaign.products = [
    ...covers.map((product) => ({ ...product, brochurePage: 1 })),
    ...remaining.flatMap((page) =>
      page.products.map((product, order) => ({
        ...product,
        brochurePage: nextIndex(page.index) + 2,
        brochureOrder: order + 1,
      })),
    ),
  ];
  campaign.coverProductCodes = covers.map((product) => product.code);
  return true;
}

// Review records are server-owned. Their display anchors are design metadata
// so a page reflow cannot accidentally edit the review text or workflow.
export function reviewCommentsForLayout(campaign: Partial<Campaign>) {
  return (campaign.reviewComments || []).map((comment) => {
    const index = comment.id
      ? campaign.reviewPagePlacements?.[comment.id]
      : undefined;
    return Number.isInteger(index) && index !== undefined && index >= 0
      ? { ...comment, pageIndex: index }
      : comment;
  });
}
