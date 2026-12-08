import type { Campaign, Product } from "../../domain/models";
import { isAppleProduct, isMacBook, isMobilePhone, isSamsungGalaxyPhone, isSamsungGalaxyTablet, usesSharedProductDefaults } from "./productTypes";

import { worksheetFinish } from "./worksheetDisplay";

const albanianWords: Record<string, string> = {
  cimimi: "çmimi",
  cmimi: "çmimi",
  cmimet: "çmimet",
  enelarese: "enëlarëse",
  enelareset: "enëlarëset",
  fshese: "fshesë",
  furre: "furrë",
  grirese: "grirëse",
  kesti: "kësti",
  keste: "këste",
  ngrohese: "ngrohëse",
  perzieres: "përzierës",
  permasa: "përmasa",
  permasat: "përmasat",
  pllake: "pllakë",
  rrobalarese: "rrobalarëse",
  rrobatharese: "rrobatharëse",
  tavoline: "tavolinë",
  televizore: "televizorë",
  tharese: "tharëse",
  zeri: "zëri",
  zhurmes: "zhurmës",
};

export function albanianBrochureText(text: string) {
  return text.normalize("NFC").replace(/(?<![\p{L}\p{N}])\p{L}+(?![\p{L}\p{N}])/gu, (word) => {
    const key = word.toLowerCase();
    if (!Object.hasOwn(albanianWords, key)) return word;
    const correction = albanianWords[key]!;
    if (word === word.toUpperCase()) return correction.toUpperCase();
    if (word[0] === word[0]?.toUpperCase())
      return correction[0]!.toUpperCase() + correction.slice(1);
    return correction;
  });
}

/** Technical values stay in the product facts. Match complete tokens so a
 * model such as 55QNED70B3C or a 5G variant keeps its printed identity. */
export function brochureProductName(
  product: Product,
  showBrandLogo = !product.hideBrandLogo,
  campaign?: Pick<Campaign, "sharedProductDefaults" | "monthlyProductDefaults" | "brochureWorkflowVersion">,
) {
  if (product.excelSource?.preserveWorksheet) {
    const caption = worksheetFinish(product)?.caption ?? product.name;
    if (/\bgalaxy\b/i.test(caption) ||
        !(isSamsungGalaxyPhone(product) || isSamsungGalaxyTablet(product))) return caption;
    // Preserve the worksheet's brand, model number, capacity and punctuation.
    return caption.replace(/^(?:(?:samsung|tablets?|smartphones?|telefon(?:a|e)?|mobile phone)\s+)*/i,
      (prefix) => prefix + "Galaxy ");
  }
  let name = product.name;
  const brand = product.brand?.trim();
  const sharedDefaults = usesSharedProductDefaults(campaign);
  const useGalaxyNames = sharedDefaults || campaign?.brochureWorkflowVersion === 1;
  const galaxyPhone = useGalaxyNames && isSamsungGalaxyPhone(product);
  const galaxyTablet = campaign?.brochureWorkflowVersion === 1 && isSamsungGalaxyTablet(product);
  const phone = galaxyPhone || isMobilePhone(product);
  if (brand && showBrandLogo && !isAppleProduct(product)) {
    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    name = name.replace(new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "gi"), "$1");
  }
  if (phone) {
    name = name.replace(/\b\d{1,3}\s*\/\s*\d{2,4}\s*(?:GB\b)?(?=\s|$)/gi, "");
  }
  if (isMacBook(product) || (isAppleProduct(product) && /\bIMAC\b/i.test(name))) {
    name = name.replace(/\b(?:M\d+(?:\s+(?:PRO|MAX|ULTRA))?|\d+[ -]CORE|PROLED XDR)\b/gi, "");
  }
  let cleaned = name
    .replace(/(?<![\p{L}\p{N}.-])\d+(?:[.,]\d+)?\s*(?:GB|TB|MB|MP|MAH|KWH|KW|W|[KMG]?HZ|KG|BTU|RPM|ML|L)(?:\s+(?:SSD|HDD|RAM|ROM))?(?![\p{L}\p{N}-])/giu, "")
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:["″”]|(?:INCH(?:ES)?|INÇ)\b)/gi, "")
    .replace(/\b\d+\s*(?:C|CORES?)[ -]*(?:CPU|GPU)\b/gi, "")
    .replace(/(?:\s*\/\s*){2,}/g, " ")
    .replace(/^[\s/,|]+|[\s/,|]+$/g, "")
    .replace(/\s{2,}/g, " ");
  if (useGalaxyNames
    ? galaxyPhone || galaxyTablet
    : phone && (brand ? /^samsung$/i.test(brand) : /\bsamsung\b/i.test(product.name))) {
    cleaned = cleaned.replace(/^(?:smartphones?|(?:mobile|cell(?:ular)?)\s+phones?|telefon(?:a|e)?(?:\s+(?:mobil[ei]?|celulare?))?)\s+/i, "");
    if (galaxyTablet) cleaned = cleaned.replace(/^tablets?\s+/i, "");
    if (cleaned && !/\bgalaxy\b/i.test(cleaned)) {
      const brandPrefix = cleaned.match(/^samsung\s+/i)?.[0] || "";
      if (!/^samsung$/i.test(cleaned))
        cleaned = `${brandPrefix}GALAXY ${cleaned.slice(brandPrefix.length)}`;
    }
  }
  return albanianBrochureText(cleaned || product.name);
}
