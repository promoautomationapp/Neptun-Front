import type {
  BrochureRecoveryEntry,
  Campaign,
  Product,
} from "../../domain/models";
import {
  coverProducts,
  materializeProductPages,
  productPageConfiguration,
  splitPages,
} from "./campaignPages";
import { includesBackCover, includesStoresPage } from "./storesSelection";
import { remapBrochurePageElements } from "./brochureRotation";

function addEntry(
  campaign: Campaign,
  deletedBy: string,
  data: Omit<BrochureRecoveryEntry, "id" | "deletedAt" | "deletedBy">,
) {
  (campaign.brochureRecovery ??= []).push(
    structuredClone({
      ...data,
      id: crypto.randomUUID(),
      deletedAt: new Date().toISOString(),
      deletedBy,
    }),
  );
}

export function rememberRemovedProduct(
  campaign: Campaign,
  code: string,
  deletedBy: string,
) {
  const products = campaign.products.filter(
    (product) => String(product.code) === code,
  );
  if (!products.length) return;
  const cover = coverProducts(campaign);
  const onCover = cover.some((product) => String(product.code) === code);
  const page = splitPages(campaign).find(({ products }) =>
    products.some((product) => String(product.code) === code),
  );
  addEntry(campaign, deletedBy, {
    kind: "product",
    title: products[0]!.name,
    products,
    pageNumber: onCover ? 1 : page && page.index + 2,
    neighbors: (onCover ? cover : page?.products || [])
      .map((product) => String(product.code))
      .filter((item) => item !== code),
    coverBanner: String(campaign.coverBannerProductCode) === code,
  });
}

export function rememberRemovedPage(
  campaign: Campaign,
  index: number,
  title: string,
  deletedBy: string,
) {
  const snapshot = productPageConfiguration(campaign, index);
  if (!snapshot) return;
  const { page, config } = snapshot;
  const key = `product-${index}`;
  const assets = Object.fromEntries(
    Object.entries(campaign.campaignAssets || {}).filter(([name]) =>
      name.startsWith(`${key}-`),
    ),
  );
  const pageOnly = (elementPage: string) => elementPage === key ? key : null;
  const rotations = remapBrochurePageElements(campaign.brochureElementRotations || {}, pageOnly, true);
  const elementOffsets = remapBrochurePageElements(campaign.brochureElementOffsets || {}, pageOnly, true);
  addEntry(campaign, deletedBy, {
    kind: "page",
    title,
    pageNumber: index + 2,
    page: {
      ...config,
      layout: page.layout,
      backgroundImage: page.backgroundImage,
      backgroundColor: page.backgroundColor,
      backgroundGradient: page.backgroundGradient,
      showFooter: page.showFooter,
      showFooterPageNumber: page.showFooterPageNumber,
    },
    artwork: campaign.pageArtworks?.[key],
    appearance: campaign.pageAppearances?.[key],
    products: page.products,
    assets,
    rotations,
    ...(Object.keys(elementOffsets).length && { elementOffsets }),
  });
}

export function rememberRemovedSupplement(
  campaign: Campaign,
  kind: "stores" | "back",
  title: string,
  deletedBy: string,
) {
  addEntry(campaign, deletedBy, {
    kind,
    title,
    ...(kind === "stores" && {
      includeStoresFooter: campaign.includeStoresFooter,
      storesDisplayVersion: campaign.storesDisplayVersion,
    }),
  });
}

function addRecoveredPage(
  campaign: Campaign,
  products: Product[],
  recovery?: BrochureRecoveryEntry,
) {
  materializeProductPages(campaign);
  const pages = splitPages(campaign);
  // Preserve the visible pages when older brochures did not store page numbers.
  const pageByProduct = new Map(
    coverProducts(campaign).map((product) => [String(product.code), 1]),
  );
  for (const page of pages)
    for (const product of page.products)
      pageByProduct.set(String(product.code), page.index + 2);
  for (const product of campaign.products) {
    const page = pageByProduct.get(String(product.code));
    if (page) product.brochurePage = page;
  }
  const index = pages.length;
  const key = `product-${index}`;
  (campaign.pages ??= {})[index] = {
    ...recovery?.page,
    keepEmpty: !products.length,
  };
  if (recovery?.artwork) (campaign.pageArtworks ??= {})[key] = recovery.artwork;
  if (recovery?.appearance)
    (campaign.pageAppearances ??= {})[key] = recovery.appearance;
  if (recovery?.pageNumber) {
    const oldKey = `product-${recovery.pageNumber - 2}`;
    for (const [name, asset] of Object.entries(recovery.assets || {}))
      (campaign.campaignAssets ??= {})[key + name.slice(oldKey.length)] = asset;
  }
  if (Object.keys(recovery?.rotations || {}).length)
    Object.assign(campaign.brochureElementRotations ??= {},
      remapBrochurePageElements(recovery!.rotations!, () => key, true));
  if (recovery?.elementOffsets)
    Object.assign(campaign.brochureElementOffsets ??= {},
      remapBrochurePageElements(recovery.elementOffsets, () => key, true));
  campaign.products.push(
    ...products.map((product, order) => ({
      ...product,
      brochurePage: index + 2,
      brochureOrder: order + 1,
    })),
  );
  return index + 2;
}

export function restoreBrochureDeletion(campaign: Campaign, id: string) {
  const entry = campaign.brochureRecovery?.find((item) => item.id === id);
  if (!entry || entry.restoredAt) return;
  const existing = new Set(
    campaign.products.map((product) => String(product.code)),
  );
  const products = (entry.products || []).filter(
    (product) => !existing.has(String(product.code)),
  );
  let pageNumber: number | undefined;
  if (entry.kind === "page") {
    pageNumber = addRecoveredPage(campaign, products, entry);
  } else if (entry.kind === "product") {
    if (!products.length) return;
    const storedOrder = products[0]?.brochureOrder;
    if (entry.pageNumber === 1) {
      const covers = coverProducts(campaign).map((product) => product.code);
      const codes = products.map((product) => product.code);
      covers.splice(
        Math.max(0, (storedOrder ?? covers.length + 1) - 1),
        0,
        ...codes,
      );
      campaign.coverProductCodes = covers;
      if (entry.coverBanner && !campaign.coverBannerProductCode)
        campaign.coverBannerProductCode = codes[0];
      campaign.products.push(
        ...products.map((product) => ({ ...product, brochurePage: 1 })),
      );
      pageNumber = 1;
    } else {
      const page = splitPages(campaign).find((page) =>
        page.products.some((product) =>
          entry.neighbors?.includes(String(product.code)),
        ),
      );
      const insertion = Math.max(0, (storedOrder ?? 1) - 1);
      const afterLast = Boolean(page && insertion >= page.products.length);
      const anchor =
        page?.products[Math.min(page.products.length - 1, insertion)];
      const position = anchor
        ? campaign.products.findIndex(
            (product) => String(product.code) === String(anchor.code),
          )
        : -1;
      if (page && anchor && position >= 0) {
        const anchorOrder =
          (anchor.brochureOrder ?? insertion + 1) + Number(afterLast);
        for (const product of campaign.products)
          if (
            product.brochurePage === anchor.brochurePage &&
            (product.brochureOrder ?? 0) >= anchorOrder
          )
            product.brochureOrder =
              (product.brochureOrder ?? 0) + products.length;
        campaign.products.splice(
          position + Number(afterLast),
          0,
          ...products.map((product, offset) => ({
            ...product,
            brochurePage: anchor.brochurePage,
            brochureOrder: anchorOrder + offset,
          })),
        );
        pageNumber = page.index + 2;
      } else pageNumber = addRecoveredPage(campaign, products);
    }
  } else if (entry.kind === "stores") {
    if (includesStoresPage(campaign)) return;
    campaign.includeStoresPage = true;
    if (!campaign.includeStoresFooter && entry.includeStoresFooter)
      campaign.includeStoresFooter = true;
    if (campaign.storesDisplayVersion === 1)
      campaign.storesDisplayVersion = entry.storesDisplayVersion;
  } else {
    if (includesBackCover(campaign)) return;
    campaign.includeBackCover = true;
  }
  entry.restoredAt = new Date().toISOString();
  return { pageNumber };
}
