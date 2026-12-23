import type { Product, Artwork, Campaign } from "../../domain/models";
import { reflowDefaultLargeBundleImages } from "./largeBundleLayout";
import { defaultProductImageScale, isTelevision } from "./tvSpecs";
import { productDesignFor } from "../settings/product-design-defaults";
import { bundleMemberByCode } from "./bundleMemberUpdates";
import { catalogDetailFacts, savedDetailEntries } from "./detailFacts";
import { isAppleProduct, isMobilePhone, usesSharedProductDefaults } from "./productTypes";
export const LG_MAGIC_REMOTE_IMAGE = "/images/lg-magic-remote.png";
const BADGE_ROOT = "/api/assets/legacy/assets/product-badges";
const FEATURE_WORDS = {
  wifi: /\bwi[\s_\p{Pd}]?fi\b/iu,
  inverter: /\binverter\b/i,
};

function plainText(value: unknown) {
  return String(value ?? "")
    .replace(/<br\s*\/?\s*>|<\/p>|<\/li>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:euml|Euml);/g, "e")
    .replace(/&(?:ccedil|Ccedil);/g, "c")
    .replace(/&nbsp;/g, " ")
    .replace(/&deg;/g, "°")
    .replace(/&amp;/g, "&")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function entries(value: unknown, prefix = ""): Array<[string, unknown]> {
  if (Array.isArray(value))
    return value.flatMap((item) => entries(item, prefix));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) =>
      entries(item, `${prefix} ${key}`.trim()),
    );
  }
  return value == null ? [] : [[prefix, value]];
}

function sourceEntries(product: Partial<Product>): Array<[string, string]> {
  return [
    ...entries(product.specs),
    ...entries(product.features),
    ...(savedDetailEntries(product) || []),
    ...catalogDetailFacts(product).map(
      ({ key, value }) => [key, value] as [string, string],
    ),
    ...entries(product.postDetails),
    ...entries(product.description),
    ...entries(product.name),
    ...Object.entries(product).filter(([key]) =>
      /^(?:wi[\s_-]?fi|haswifi|supports?wifi|inverter|hasinverter|energyclass|energyrating|energylabel)$/i.test(
        key,
      ),
    ),
  ].map(([key, value]) => [plainText(key), plainText(value)]);
}

export function isAirConditioner(product: Partial<Product> = {}) {
  const category = plainText(
    `${product.category || ""} ${product.subcategory || ""}`,
  );
  const name = plainText(product.name);
  if (
    /aksesore|accessor|telekomand|remote|mbrojtes|cover|usb\s+wireless/i.test(
      `${category} ${name}`,
    )
  )
    return false;
  const ac =
    /\b(?:kondicioner|kondicionere|conditioner|conditioners|air[\s-]*conditioning|klima|klime|klimatik|klimatizim)\b/i;
  return (
    ac.test(category) ||
    /^(?:KONDICIONER|AIR[\s-]*CONDITIONER|KLIMA)\b/i.test(name)
  );
}

const explicitNo =
  /^(?:false|no|jo|0|none|n\/a|pa|nuk\s+(?:ka|mbeshtet\w*)|not\s+(?:available|supported|included)|disabled|off|optional|opsionale?)\b/i;

function isPrinter(product: Partial<Product>) {
  const category = plainText(
    `${product.category || ""} ${product.subcategory || ""}`,
  );
  const name = plainText(product.name);
  return /\b(?:printer(?:s|at|et)?|shtypes)\b/i.test(category) ||
    /^(?:printer|shtypes)\b/i.test(name);
}

function hasWifi(
  product: Partial<Product>,
  source: Array<[string, string]>,
  { printer = false, directNetworkFacts = false } = {},
) {
  const networkFields = directNetworkFacts
    ? [...source, ...Object.entries(product).filter(([key, value]) =>
        /^(?:wlan|wireless(?:connectivity|capability)?)$/i.test(key) &&
        ["boolean", "number", "string"].includes(typeof value),
      ).map(([key, value]): [string, string] => [key, plainText(value)])]
    : source;
  const networkLabel = directNetworkFacts
    ? /^(?:wireless(?:[\s_-]*(?:connectivity|capability))?|wlan)$/i
    : /^(?:wireless(?:\s+(?:connectivity|capability))?|wlan)$/i;
  const wirelessSpecs = networkFields.flatMap(([key, value]): Array<[string, string]> => {
    if (directNetworkFacts && /\b802\.11[a-z0-9]*\b/i.test(value)) {
      const denied = explicitNo.test(value) ||
        /\b(?:without|no|pa|optional|opsionale)\s+(?:support\s+for\s+)?802\.11/i.test(value) ||
        /\b802\.11[a-z0-9]*\s*[-:]?\s*(?:not\s+(?:available|supported|included)|optional|opsionale)\b/i.test(value);
      return [["wifi", denied ? "no" : "yes"]];
    }
    if (!networkLabel.test(key)) return [];
    // Other wireless products can be Bluetooth-only. A generic yes/no is
    // meaningful on printer network specs or a specific WLAN field.
    const networkAnswer = !directNetworkFacts || printer || /^wlan$/i.test(key);
    if (explicitNo.test(value)) return networkAnswer ? [["wifi", value]] : [];
    if (/\b(?:802\.11|wlan)\b/i.test(value) ||
        (networkAnswer && /^(?:true|yes|po|1|supported|available|included)$/i.test(value)))
      return [["wifi", "yes"]];
    return [];
  });
  // HP's specifications confirm Wi-Fi for the M141w (7MD74A).
  if (printer && /\bHP\b/i.test(`${product.brand || ""} ${product.name || ""}`) &&
      /\b(?:M141W|7MD74A)\b/i.test(product.name || "")) {
    wirelessSpecs.push(["wifi", "yes"]);
  }
  return hasFeature([...networkFields, ...wirelessSpecs], "wifi");
}

function hasLgMagicRemote(product: Partial<Product>) {
  const lg = product.brand?.trim()
    ? /^LG$/i.test(product.brand.trim())
    : /\bLG\b/i.test(product.name || "");
  if (!lg || !isTelevision(product)) return false;
  const remote = /\b(?:magic[\s-]+remote|telekomand[ae]\s+magjike)\b/i;
  const facts = sourceEntries(product).filter(([key, value]) =>
    Boolean(value) && remote.test(`${key} ${value}`),
  );
  const excludesRemote = facts.some(([key, value]) =>
    (remote.test(key) && explicitNo.test(value)) ||
    /\b(?:without|no|pa|optional|opsionale)\s+(?:AI\s+)?(?:magic[\s-]+remote|telekomand[ae]\s+magjike)\b/i.test(`${key} ${value}`) ||
    /\b(?:magic[\s-]+remote|telekomand[ae]\s+magjike)\s*[-:]?\s*(?:is\s+)?(?:not\s+(?:included|supplied)|sold\s+separately|optional|ready|compatible|jo)\b/i.test(`${key} ${value}`),
  );
  return facts.length > 0 && !excludesRemote;
}

function mentionsFeature(
  key: string,
  value: string,
  feature: keyof typeof FEATURE_WORDS,
) {
  const words = FEATURE_WORDS[feature];
  const featureKey = words.test(key.replace(/^(?:has|supports?)/i, ""));
  if (featureKey && !value) return 0;
  if (featureKey && explicitNo.test(value)) return -1;
  if (
    featureKey &&
    /^(?:true|yes|po|1|supported|available|included)$/i.test(value)
  )
    return 1;
  const clauses = `${key}: ${value}`.split(/[\n;,|]|\b(?:but|por|dhe|and)\b/i);
  let mentioned = false;
  for (const clause of clauses) {
    const match = clause.match(words);
    if (!match) continue;
    mentioned = true;
    const before = clause.slice(
      Math.max(0, (match.index ?? 0) - 28),
      match.index ?? 0,
    );
    const after = clause.slice((match.index ?? 0) + match[0].length);
    if (
      /(?:\b(?:no|not|without|pa|jo|false|non|nuk\s+ka)\s*[-:]?\s*)$/i.test(
        before,
      ) ||
      /^\s*[-:]?\s*(?:no|jo|false|0|none|nuk\s+(?:ka|mbeshtet\w*)|not\s+(?:available|supported|included)|disabled|off|optional|opsionale?|ready)\b/i.test(
        after,
      )
    )
      return -1;
  }
  return mentioned ? 1 : 0;
}

function hasFeature(
  source: Array<[string, string]>,
  feature: keyof typeof FEATURE_WORDS,
) {
  const states = source.map(([key, value]) =>
    mentionsFeature(key, value, feature),
  );
  // An explicit denial wins over a feature word embedded in a model name or description.
  return !states.includes(-1) && states.includes(1);
}

function hasInverter(source: Array<[string, string]>) {
  if (source.some(([key, value]) => mentionsFeature(key, value, "inverter") === -1))
    return false;
  return hasFeature(source, "inverter") || source.some(([key, value]) => {
    const text = `${key} ${value}`;
    return /°|temperatur|temperature/i.test(text) &&
      /[-−]\s*\d+(?:[.,]\d+)?\s*°?\s*c?[\s\S]{0,50}\+\s*\d+(?:[.,]\d+)?\s*°?\s*c?/i.test(text);
  });
}

/** Resolve the current artwork for saved copies of the shipped badges. */
export function productBadgeImage(image: string | undefined) {
  switch (image) {
    case `${BADGE_ROOT}/inverter.svg`:
    case "/assets/product-badges/inverter.svg":
      return "/product-badges/inverter.svg";
    case `${BADGE_ROOT}/energy-a-plus-plus-plus.svg`:
    case "/assets/product-badges/energy-a-plus-plus-plus.svg":
      return "/product-badges/energy-a-plus-plus-plus.svg";
    default:
      return image;
  }
}

function firstEnergyClass(text: string) {
  return (
    text
      .match(/\bA\s*(\+{0,3})(?![\w+])/i)?.[0]
      .replace(/\s/g, "")
      .toUpperCase() || null
  );
}

function energyClass(source: Array<[string, string]>) {
  const keyed = source.filter(([key]) => /energ|efficien|klas/i.test(key));
  for (const [, value] of keyed) {
    if (explicitNo.test(value)) return null;
    const grade = firstEnergyClass(value);
    if (grade) return grade === "A++" || grade === "A+++" ? grade : null;
  }
  for (const [key, value] of source) {
    const text = `${key} ${value}`;
    const grade = firstEnergyClass(text);
    if (grade === "A++" || grade === "A+++") {
      if (/\b(?:no|not|without|pa|jo|false)\s*[:=-]?\s*A\s*\+/i.test(text))
        continue;
      return grade;
    }
  }
  return null;
}

export function airConditionerFeatures(
  product: Partial<Product>,
  sourceDefaults: { wifi?: boolean; inverter?: boolean } = {},
) {
  const source = [
    ...Object.entries(sourceDefaults).map(
      ([key, value]) => [key, String(value)] as [string, string],
    ),
    ...sourceEntries(product),
  ];
  return {
    wifi: isAirConditioner(product) && hasFeature(source, "wifi"),
    inverter: isAirConditioner(product) && hasInverter(source),
    energy: isAirConditioner(product) && energyClass(source) === "A+++",
  };
}

export function defaultProductArtworks(
  product: Partial<Product> = {},
  campaign: Partial<Campaign> = {},
) {
  if (isBundleOffer(product)) {
    const photo = productDesignFor(campaign).photo;
    return defaultBundleImages(product).map((artwork) => {
      const member = bundleMemberByCode(product, artwork.memberCode || "");
      const applePhone = campaign.brochureWorkflowVersion === 1 && member &&
        isAppleProduct(member) && isMobilePhone(member) && !member.brochureImageManual;
      const scale = member && photo.mode === "automatic"
        ? applePhone ? 1.12 : photo.automaticTvSizing ? defaultProductImageScale(member) : 1
        : 1;
      if (scale === 1) return campaign.brochureWorkflowVersion === 1 && member && !member.brochureImageManual
        ? { ...artwork, fitVisiblePhoto: true, image: member.aiCutoutValidated && member.image ? member.image : artwork.image }
        : artwork;
      const width = artwork.width || 0;
      const height = artwork.height || 0;
      return {
        ...artwork,
        fitVisiblePhoto: true,
        ...(applePhone && member.aiCutoutValidated && member.image ? { image: member.image } : {}),
        x: (artwork.x || 0) + (width * (1 - scale)) / 2,
        y: (artwork.y || 0) + (height * (1 - scale)) / 2,
        width: width * scale,
        height: height * scale,
      };
    });
  }
  const sharedDefaults = usesSharedProductDefaults(campaign);
  const remote: Artwork[] = hasLgMagicRemote(product)
    ? [{
      id: "lg-magic-remote",
      type: "image",
      label: "LG Magic Remote",
      image: LG_MAGIC_REMOTE_IMAGE,
      relativeTo: "image",
      x: 44,
      y: 85,
      width: 18,
      zIndex: 14,
    }]
    : [];
  if (!sharedDefaults && remote.length) return remote;
  const conditioner = isAirConditioner(product);
  const printer = isPrinter(product);
  if (!sharedDefaults && !conditioner && !printer) return [];
  const source = sourceEntries(product);
  if (conditioner && campaign.skipDuplicateInverterDetail) {
    for (const row of source)
      row[1] = row[1].replace(/\b(inverter)(?=wi[ -]?fi\b)/ig, "$1 ");
  }
  const artworks: Artwork[] = [];
  if ((campaign.brochureWorkflowVersion !== 1 || conditioner || printer) && (sharedDefaults ? hasWifi(product, source, { printer, directNetworkFacts: true })
    : conditioner ? hasFeature(source, "wifi") : hasWifi(product, source, { printer })))
    artworks.push({
      id: conditioner ? "ac-wifi" : printer ? "printer-wifi" : "product-wifi",
      type: "wifi",
      label: "WiFi",
      image: sharedDefaults ? "/product-badges/wifi.svg" : `${BADGE_ROOT}/wifi.svg`,
      relativeTo: "image",
      // Keep the screen-size corner clear on TVs. The badge follows the photo.
      x: sharedDefaults && isTelevision(product) ? 3 : sharedDefaults ? 87 : 90,
      y: campaign.brochureWorkflowVersion === 1 && printer ? -20 : sharedDefaults ? (conditioner ? -20 : 3) : conditioner ? -28 : 5,
      width: 10,
    });
  if (conditioner && hasInverter(source))
    artworks.push({
      id: "ac-inverter",
      type: "inverter",
      label: "+inverter",
      image: `${BADGE_ROOT}/inverter.svg`,
      relativeTo: "image",
      x: 3,
      y: 8,
      width: 32,
    });
  const grade = conditioner ? energyClass(source) : null;
  if (grade === "A+++")
    artworks.push({
      id: "ac-energy",
      type: "energy",
      label: grade,
      image: `${BADGE_ROOT}/${grade === "A+++" ? "energy-a-plus-plus-plus" : "energy-a-plus-plus"}.svg`,
      relativeTo: "image",
      x: 3,
      y: 47,
      width: 12,
    });
  return [...remote, ...artworks.flatMap((artwork) => {
    const key =
      artwork.type === "energy"
        ? artwork.label === "A+++"
          ? "energy-a-plus-plus-plus"
          : "energy-a-plus-plus"
        : artwork.type;
    const choice = key ? campaign.iconDefaults?.[key] : undefined;
    return choice?.visible === false
      ? []
      : [{ ...artwork, image: productBadgeImage(choice?.image || artwork.image) }];
  })];
}

// Height of the Wi-Fi artwork plus a small gap, relative to badge width.
export const wifiClearanceRatio = 44 / 64 + 0.16;
export function autoWifiBadge(item: Artwork) {
  return (item.id === "ac-wifi" || item.id === "printer-wifi") &&
    item.relativeTo === "image" && !item.manualPlacement && !item.hidden && !!item.image;
}

export function effectiveProductArtworks(
  product: Partial<Product> = {},
  campaign: Partial<Campaign> = {},
) {
  // An empty saved list records deletion; never regenerate defaults over that edit.
  if (!Array.isArray(product.productArtworks))
    return defaultProductArtworks(product, campaign);
  const artworks = reflowDefaultLargeBundleImages(
    product,
    product.productArtworks,
  ).map((artwork) => ({ ...artwork, image: productBadgeImage(artwork.image) }));
  return artworks.some((item) => item.usesPrimaryImage)
    ? artworks.map((item) =>
        item.usesPrimaryImage ? { ...item, image: product.image } : item,
      )
    : artworks;
}

export function usesProductArtworkLayer(artwork: Artwork) {
  return artwork.relativeTo === "image" ||
    artwork.relativeTo === "photo-area" || artwork.relativeTo === "product";
}
import { defaultBundleImages, isBundleOffer } from "./productBundles";

export function isExtraProductImage(item: Artwork) {
  return item.type === "image" && item.relativeTo === "product" &&
    Boolean(item.image) && !item.usesPrimaryImage && item.id !== "lg-magic-remote";
}

export function toggleImageDepth(items: Artwork[], index: number) {
  return items.map((item, i) => i === index
    ? { ...item, zIndex: (item.zIndex ?? 14) < 0 ? 14 : -1 }
    : item);
}
