import type { Product } from "../../domain/models";
import { importCode, isBundleOffer } from "./productBundles";
import { isMobilePhone } from "./productTypes";
import { normalize } from "./utils";
import { warrantyDuration } from "./warranty";

export interface ImportedColor {
  name: string;
  hex: string;
}

// Longest phrases come first so a named finish remains a single color choice.
const COLOR_WORDS: [string, string][] = [
  ["natural titanium", "#b9b3a7"],
  ["black titanium", "#3c3c3d"],
  ["white titanium", "#d9d9d6"],
  ["blue titanium", "#4b5360"],
  ["stainless steel", "#b5babd"],
  ["space black", "#30343a"],
  ["deep blue", "#1d395b"],
  ["dark blue", "#243f75"],
  ["navy blue", "#243f75"],
  ["cloud blush", "#e8c2c5"],
  ["sky blue", "#8bc5e9"],
  ["light blue", "#9ac9e5"],
  ["gracier blue", "#9bc8df"],
  ["glacier blue", "#9bc8df"],
  ["cosmic orange", "#dc7b49"],
  ["light gold", "#d9c7a4"],
  ["pink gold", "#d9ada4"],
  ["mocha brown", "#91705d"],
  ["space grey", "#777c82"],
  ["space gray", "#777c82"],
  ["gaphite grey", "#575d62"],
  ["graphite grey", "#575d62"],
  ["e argjendte", "#c9ced1"],
  ["e gjelber", "#4d9c7d"],
  ["e kaltert", "#4f8fc7"],
  ["e kalter", "#4f8fc7"],
  ["e bardhe", "#f5f5f1"],
  ["i bardhe", "#f5f5f1"],
  ["e zeze", "#25292e"],
  ["i zi", "#25292e"],
  ["e kuqe", "#c95051"],
  ["i kuq", "#c95051"],
  ["e verdhe", "#efca49"],
  ["e arte", "#ccae65"],
  ["starlight", "#e8e1d1"],
  ["midnight", "#303944"],
  ["lavender", "#b8a3cf"],
  ["cream", "#eee5cd"],
  ["mint", "#b0d6c0"],
  ["navy", "#243f75"],
  ["steel", "#b5babd"],
  ["inox", "#b5babd"],
  ["black", "#25292e"],
  ["white", "#f5f5f1"],
  ["silver", "#c9ced1"],
  ["grey", "#8d9398"],
  ["gray", "#8d9398"],
  ["graphite", "#575d62"],
  ["gaphit", "#575d62"],
  ["green", "#4d9c7d"],
  ["blue", "#4f8fc7"],
  ["violet", "#8c77b5"],
  ["purple", "#8c77b5"],
  ["red", "#c95051"],
  ["pink", "#e7a8bd"],
  ["beige", "#c9b79d"],
  ["gold", "#ccae65"],
  ["brown", "#806751"],
  ["yellow", "#efca49"],
  ["orange", "#dc7b49"],
  ["squad", "#6e7659"],
  ["vjollce", "#8c77b5"],
  ["portokalli", "#dc7b49"],
  ["argjend", "#c9ced1"],
  ["bezhe", "#c9b79d"],
  ["roze", "#e7a8bd"],
  ["kafe", "#806751"],
  ["gri", "#8d9398"],
  ["hiri", "#8d9398"],
  ["blu", "#4f8fc7"],
];

const colorPattern = new RegExp(
  `(^|[^a-z0-9])(${COLOR_WORDS.map(([name]) => name).join("|")})(?=$|[^a-z0-9])`,
  "g",
);
// Keep the earlier matcher for saved campaigns. Match an entire finish before
// its base hue so Ghost Black and Black retain separate SKUs and swatches.
const finishes = new Map<string, string>([
  ...COLOR_WORDS,
  ["ultramarine", "#858ff1"], ["ultra marine", "#858ff1"],
  ["teal", "#72b3ae"], ["desert titanium", "#c9ad94"], ["jet black", "#161719"],
  ["dark bronze", "#735342"], ["bronze", "#98704c"], ["olive", "#8a8355"],
  ["rose gold", "#deb1a4"], ["sand", "#d2bda6"], ["champagne", "#d5bd9e"],
  ["ghost black", "#47494f"], ["ghost white", "#dfdedb"], ["ghost purple", "#ac9ecc"],
  ["obsidian", "#313234"], ["porcelain", "#edeae2"], ["hazel", "#828879"],
  ["jade", "#75a699"], ["lilac", "#c9b5e0"], ["sage", "#abb99e"],
  ["coral", "#ed8175"], ["peach", "#efb695"], ["burgundy", "#743047"],
  ["indigo", "#414782"], ["turquoise", "#49b5b8"], ["cyan", "#52bacd"],
  ["titanium", "#a39e96"], ["silver shadow", "#b8bdc5"], ["blueblack", "#243247"],
  ["black onyx", "#222427"], ["onyx", "#222427"], ["iceblue", "#b1d1e4"],
  ["glacier silver", "#c9ced1"], ["glacier", "#d5e7ef"], ["mystic rose", "#e4a8b3"],
  ["midnight blue", "#263751"], ["ocean blue", "#33719e"], ["forest green", "#315a48"],
]);
const shades = "ghost|transparent|light|dark|deep|soft|pastel|matte|metallic|glossy|phantom|mystic|glacier|awesome|icy|ice|frost|cloud|ocean|sky|forest|arctic|cosmic|midnight|space|pearl|dusty|sunset|natural|titanium|graphite|navy|onyx|rose";
const finishPattern = new RegExp(
  `(?:^|[^a-z0-9])((?:(?:${shades})[ -]+)?(${[...finishes.keys()].sort((a,b) => b.length - a.length).join("|").replaceAll(" ", "[ -]+")}))(?=$|[^a-z0-9])`, "g",
);
export function namedFinish(value: string) {
  const name = normalize(value);
  const match = [...name.matchAll(finishPattern)].at(-1);
  if (!match || (match.index === 0 && /^black\s*[+&]\s*decker\b/.test(name))) return null;
  const phrase = match[1]!.replace(/[ -]+/g, " ");
  const hue = match[2]!.replace(/[ -]+/g, " ");
  const hex = finishes.get(phrase) || finishes.get(hue)!;
  return { color: { name: phrase, hex }, start: match.index! + match[0].length - match[1]!.length, length: match[1]!.length };
}

const watchName = /^(?:smartwatch\s+apple|apple\s+watch)\b/i;
const watchBand = /\s+(?:w\/?|with|me)\s+.*\b(?:band|strap)\b.*$/i;
const editorialNote = /[([]\s*(?:demo|t[eë] shkruhet[^)\]]*|model i ri)\s*[)\]]/gi;

export function importedColor(value: unknown): ImportedColor | null {
  const matches = [...normalize(String(value ?? "")).matchAll(colorPattern)];
  // The finish normally follows the model; this also avoids a brand such as
  // BLACK+DECKER overriding the WHITE finish at the end of a description.
  const name = matches.at(-1)?.[2];
  const hex = COLOR_WORDS.find(([word]) => word === name)?.[1];
  return name && hex ? { name, hex } : null;
}

function comparableModelCode(value: string, modelName = value) {
  if (/\bsony\b/i.test(modelName))
    return value.replace(/\bwh[-\s]?ch(\d{3}n)[bclpw]\b/gi, "WHCH$1");
  if (!/\bsamsung\b/i.test(modelName)) return value;
  // Named generation, size and connectivity remain in the comparison. Only
  // the finish/retail suffix changes: L350 vs L355 (LTE) and R390 vs R395 stay
  // distinct. Phone hardware letters also remain: A376B must not become A376E.
  if (/\b(?:buds|watch|fit)\s*\d/i.test(modelName))
    return value.replace(/\b(sm-[rl]\d{3})[a-z0-9]{4,}\b/gi, "$1");
  if (
    /\b[afmsz]\d{2,3}\b/i.test(modelName) &&
    /\b(?:\d+\s*\/\s*\d+|\d+\s*(?:gb|tb))\b/i.test(modelName)
  )
    return value.replace(/\b(sm-[afmsz]\d{3}[a-z])[a-z0-9]{4,}\b/gi, "$1");
  return value;
}

/** Color and stock-condition labels are not model names. Capacities, sizes,
 * generations and identifying model bases remain part of the comparison. */
export function colorVariantName(value: string) {
  return comparableModelCode(normalize(value))
    .toLowerCase()
    .replace(editorialNote, " ")
    .replace(colorPattern, "$1 ")
    .replace(/\bdemo\b/g, " ")
    .replace(/[\s,;:()[\]{}]+/g, " ")
    .trim();
}

/** Keep the original model typography while hiding its selected finish. */
export function displayVariantName(value: string, color: ImportedColor | null) {
  if (!color) return value;
  if (watchName.test(value)) value = value.replace(watchBand, "");
  const normalized = normalize(value);
  const brandPrefix = normalized.match(/^black\s*[+&]\s*decker\b/)?.[0].length || 0;
  const matches = [...normalized.matchAll(colorPattern)].filter(
    (match) => {
      if (match.index! < brandPrefix) return false;
      const name = match[2]!;
      return (
        name === color.name ||
        COLOR_WORDS.find(([word]) => word === name)?.[1] === color.hex ||
        name.endsWith(` ${color.name}`) ||
        color.name.endsWith(` ${name}`)
      );
    },
  );
  let result = value;
  // The last matching phrase is the finish. Preserve a color word that is
  // also part of the brand, for example BLACK+DECKER ... BLACK.
  for (const match of matches.slice(-1)) {
    const start = match.index! + match[1]!.length;
    result = result.slice(0, start) + result.slice(start + match[2]!.length);
  }
  return (
    comparableModelCode(result)
      .replace(editorialNote, " ")
      .replace(/\bdemo\b/gi, " ")
      .replace(/\(\s*\)|\[\s*\]|\{\s*\}/g, " ")
      .replace(/([([{])\s*[,;]\s*/g, "$1")
      .replace(/[,;]\s*([)\]}])/g, "$1")
      .replace(/\s+/g, " ")
      .replace(/\s*[-–—|,;/]\s*$/, "")
      .trim() || value
  );
}

const colorLabel = /^(?:colou?rs?|ngjyr\w*|finish)\s*$/i;
const colorSpec = /colou?r|ngjyr|\bfinish\b/i;

function colorDetailValue(detail: NonNullable<Product["brochureDetails"]>[number]) {
  if (typeof detail !== "string" && colorLabel.test(normalize(detail.key)))
    return detail.text;
  return (typeof detail === "string" ? detail : detail.text)
    .match(/^\s*(?:colou?rs?|ngjyr\w*|finish)\s*[:–-]\s*(.+)$/i)?.[1];
}

// The band length is a choice within the watch offer. Keep generation,
// connectivity, case diameter and material as part of the model identity.
export function worksheetModel(product: Product) {
  const original = product.name.trim();
  const watch = watchName.test(original);
  const name = watch ? original.replace(watchBand, "")
    .replace(/\s*[-–]?\s*\b(?:S\s*\/\s*M|M\s*\/\s*L)\s*$/i, "") : original;
  const finish = namedFinish(name);
  const color = finish?.color || (watch ? namedFinish(original)?.color : null);
  const caption = finish
    ? (name.slice(0, finish.start) + name.slice(finish.start + finish.length))
      .replace(/\(\s*\)|\[\s*\]/g, " ").replace(/\s+/g, " ").replace(/[\s,|/–—-]+$/, "").trim()
    : name;
  return { color, caption: caption || original };
}

export function productImportColor(product: Product, explicit?: unknown) {
  if (product.excelSource?.namedFinishes) {
    const finish = namedFinish(String(explicit || product.excelSource.finish || ""))?.color ||
      worksheetModel(product).color;
    if (finish) return finish;
  }
  return (
    importedColor(explicit) ||
    importedColor(watchName.test(product.name) ? product.name.replace(watchBand, "") : product.name) ||
    Object.entries(product.specs || {})
      .filter(([key]) => colorSpec.test(key))
      .map(([, value]) => importedColor(value))
      .find((color) => color !== null) ||
    product.brochureDetails
      ?.map((detail) => importedColor(colorDetailValue(detail)))
      .find((color) => color !== null) ||
    null
  );
}

function comparableDetailText(value: string) {
  const detail = normalize(value).trim();
  // Some worksheets split the same storage and RAM values with a comma,
  // slash or line break and label RAM on only one of the variant rows.
  const memoryPair =
    /^(?:memor\w*\s*[:·]\s*)?\d+\s*(?:gb|tb)[\s,;·/]+\d+\s*(?:gb|tb)(?:\s*ram)?$/i;
  if (memoryPair.test(detail)) {
    return detail.match(/\d+\s*(?:gb|tb)/g)!.map((part) =>
      part.replace(/\s/g, ""),
    ).join("/");
  }
  return detail.replace(/(\d),(?=\d)/g, "$1.")
    .replace(/[\s"'“”’:,;·()[\]]/g, "");
}

function comparableDetails(product: Product) {
  const names = new Set([
    colorVariantName(product.name),
    ...(product.brochureVariants || []).flatMap((variant) =>
      typeof variant.name === "string" ? [colorVariantName(variant.name)] : [],
    ),
  ]);
  return new Set((product.brochureDetails || [])
    .filter((detail) => colorDetailValue(detail) === undefined)
    .map((detail) => (typeof detail === "string" ? detail : detail.text))
    .map((detail) => normalize(detail).replace(/\s+/g, " "))
    .filter((detail) =>
      detail && !names.has(colorVariantName(detail)) &&
      !/^(?:zbritj\w*|discount|cmim\w*|price|model i ri)\b/.test(detail),
    )
    .map(comparableDetailText)
    .filter(Boolean));
}

function variantSpecificFact(key: string) {
  const label = normalize(key).replace(/[_-]+/g, " ");
  return (
    colorSpec.test(label) ||
    /\b(?:sku|ean|barcode|upc|gtin|mpn|asin|serial)\b/.test(label) ||
    /^(?:name|description|catalog(?:ue)? (?:name|title)|emertim\w*|kodi|product (?:name|code|url|link)|item (?:name|code|number)|model code|manufacturer part number|selected variant|image url|imageurl|pulla|zbritj\w*|discount)(?:\s|$)/.test(
      label,
    )
  );
}

function comparableFact(product: Product, key: string, value: unknown) {
  const text = comparableModelCode(
    normalize(String(value)),
    `${product.brand || ""} ${product.name}`,
  );
  return /model/i.test(key) ? colorVariantName(text) : comparableDetailText(text);
}

function matchesWorksheetModel(left: Product, right: Product) {
  const [leftName, rightName] = [left, right].map(({ name }) => colorVariantName(name));
  if (watchName.test(left.name) && watchName.test(right.name)) {
    const version = /\bv\d+\b/i;
    const a = leftName!.match(version)?.[0];
    const b = rightName!.match(version)?.[0];
    if (a && b && a !== b) return false;
    const watchModel = (name: string) => colorVariantName(
      name.replace(watchBand, "").replace(watchName, "apple watch").replace(version, " "),
    ).replace(/\bse\s+(?=\d)/, "se");
    return watchModel(left.name) === watchModel(right.name);
  }
  if (!isMobilePhone(left) || !isMobilePhone(right)) return false;
  const memory = /\b\d+(?:[.,]\d+)?\s*(?:gb|tb)\b/gi;
  const completeMemory = (product: Product) => product.brochureDetails?.some((detail) =>
    ((typeof detail === "string" ? detail : detail.text).match(memory)?.length || 0) === 2,
  );
  if (!completeMemory(left) || !completeMemory(right)) return false;
  const storage = (name: string) => name.match(/\/\s*(\d{2,4})\s*(gb|tb)?\b/)?.slice(1).join("");
  if (storage(leftName!)?.replace(/gb$/, "") !== storage(rightName!)?.replace(/gb$/, "")) return false;
  const network = /\b[45]g\b/;
  const a = leftName!.match(network)?.[0];
  const b = rightName!.match(network)?.[0];
  if (a && b && a !== b) return false;
  const phoneModel = (name: string) => name
    .replace(/\b\d+\s*(?:gb)?\s*\/\s*\d{2,4}\s*(?:gb|tb)?\b/g, " ")
    .replace(network, " ")
    .replace(/\s+/g, " ")
    .trim();
  return phoneModel(leftName!) === phoneModel(rightName!);
}

/** Match the offer's core model, price and facts. For grouped worksheet rows,
 * matching complete specs can resolve a conflicting merchandising caption. */
export function sameColorVariantModel(left: Product, right: Product, worksheet = false) {
  if (
    left.brand &&
    right.brand &&
    normalize(left.brand) !== normalize(right.brand)
  )
    return false;
  if (
    !(Number(left.regular) > 0) ||
    Number(left.regular) !== Number(right.regular) ||
    !(Number(left.sale) > 0) ||
    Number(left.sale) !== Number(right.sale)
  )
    return false;
  if (
    left.warranty &&
    right.warranty &&
    (warrantyDuration(left.warranty)?.months ?? normalize(left.warranty)) !==
      (warrantyDuration(right.warranty)?.months ?? normalize(right.warranty))
  )
    return false;
  const leftDetails = comparableDetails(left);
  const rightDetails = comparableDetails(right);
  const family = colorVariantName(left.name);
  const enhanced = worksheet && left.excelSource?.namedFinishes && right.excelSource?.namedFinishes;
  const identity = (product: Product) => {
    const caption = worksheetModel(product).caption;
    const model = watchName.test(caption)
      ? caption.replace(watchName, "Apple Watch").replace(/\s+alu(?:miniu?m)?\s+case\s*$/i, "")
      : caption;
    return colorVariantName(model).replace(/(\d)\s+(gb|tb|mm)\b/g, "$1$2");
  };
  const model = enhanced ? identity(left) : "";
  const sameCaption = family === colorVariantName(right.name) ||
    Boolean(model && model === identity(right));
  // A demo SKU is a display sample. At the same worksheet position, use
  // the retail model's specifications and price even if demo RAM differs.
  const slot = (product: Product) => Object.entries(product.excelSource?.cells || {})
    .find(([name]) => /^(?:(?:brochure|leaflet|page)\s*position|position|pozicioni|renditja)$/.test(normalize(name).trim()))?.[1];
  const sameSlot = worksheet && left.excelSource?.preserveWorksheet &&
    right.excelSource?.preserveWorksheet &&
    Boolean(slot(left)) && slot(left) === slot(right);
  if (sameSlot && enhanced && sameCaption && family &&
      (productImportColor(left) || productImportColor(right))) return true;
  if (sameSlot && family && (left.brochureVariants?.length || productImportColor(left)) && (right.brochureVariants?.length || productImportColor(right))) {
    if (sameCaption) return true;
    const demo = /\bdemo\b/i.test(left.name) !== /\bdemo\b/i.test(right.name);
    if (demo && matchesWorksheetModel(left, right)) return true;
  }
  const [fewer, more] = leftDetails.size <= rightDetails.size
    ? [leftDetails, rightDetails]
    : [rightDetails, leftDetails];
  const sameDetails = [...fewer].every((detail) => more.has(detail)) &&
    (fewer.size === more.size || (worksheet && sameCaption && fewer.size >= 2));
  if (fewer.size && !sameDetails) return false;
  const sharedWorksheetSpecs = worksheet && fewer.size > 0 &&
    fewer.size === more.size && sameDetails;
  const reconciledCaption = !sameCaption &&
    sharedWorksheetSpecs && matchesWorksheetModel(left, right);
  if (!family || (!sameCaption && !reconciledCaption))
    return false;
  const compareKey = (key: string) => !variantSpecificFact(key) &&
    !(reconciledCaption && /^(?:model\b|ram\b|memor|storage|band\b|strap\b|\bcase color)/i.test(key));
  const rightFacts = new Map(
    Object.entries(right.specs || {})
      .filter(([key]) => compareKey(key))
      .map(([key, value]) => [
        normalize(key),
        comparableFact(right, key, value),
      ]),
  );
  return Object.entries(left.specs || {}).every(([key, value]) => {
    if (!compareKey(key)) return true;
    const factKey = normalize(key);
    return (
      !rightFacts.has(factKey) ||
      rightFacts.get(factKey) === comparableFact(left, key, value)
    );
  });
}

export interface ColorVariantCandidate {
  product: Product;
  color: ImportedColor | null;
  eligible?: boolean;
  /** Sheet prices can describe the shared offer without changing member facts. */
  regular?: number | string | null;
  sale?: number | null;
}

/** Preserve the first product's artwork/facts and one price for every model. */
export function collapseImportedColorVariants(
  candidates: readonly ColorVariantCandidate[],
  worksheet = false,
) {
  const collapsed: ColorVariantCandidate[] = [];
  const ordered = worksheet && candidates.every(c => c.product.excelSource?.preserveWorksheet)
    ? [...candidates].sort((a,b) => Number(/\bdemo\b/i.test(a.product.name)) - Number(/\bdemo\b/i.test(b.product.name)))
    : candidates;
  for (const candidate of ordered) {
    const parent = collapsed.find(
      (entry) =>
        candidate.eligible !== false &&
        entry.eligible !== false &&
        (worksheet ? entry.color || candidate.color : entry.color && candidate.color) &&
        !isBundleOffer(entry.product) &&
        !isBundleOffer(candidate.product) &&
        sameColorVariantModel(
          {
            ...entry.product,
            regular: entry.regular ?? entry.product.regular,
            sale: String(entry.sale ?? entry.product.sale ?? ""),
          },
          {
            ...candidate.product,
            regular: candidate.regular ?? candidate.product.regular,
            sale: String(candidate.sale ?? candidate.product.sale ?? ""),
          },
          worksheet,
        ),
    );
    if (!parent) {
      collapsed.push({
        ...candidate,
        product: structuredClone(candidate.product),
      });
      continue;
    }
    const product = parent.product;
    product.brochureVariants ||= [
      {
        code: product.code,
        name: product.name,
        ...(product.url && { url: product.url }),
        color: parent.color || undefined,
      },
    ];
    const variants = candidate.product.brochureVariants || [
      {
        code: candidate.product.code,
        name: candidate.product.name,
        ...(candidate.product.url && { url: candidate.product.url }),
        color: candidate.color || undefined,
      },
    ];
    for (const variant of variants) {
      if (
        !product.brochureVariants.some(
          (existing) => importCode(existing.code) === importCode(variant.code),
        )
      )
        product.brochureVariants.push(structuredClone(variant));
    }
    if (product.brochureVariants.length > 1) {
      // Always derive the caption from the original SKU, never repeatedly
      // strip words from an already shortened name as more rows arrive.
      const firstName = product.brochureVariants[0]?.name;
      const originalName = typeof firstName === "string" ? firstName : product.name;
      product.name = product.excelSource?.namedFinishes
        ? displayVariantName(worksheetModel({ ...product, name: originalName }).caption, parent.color)
        : displayVariantName(product.name, parent.color);
    }
    if (candidate.product.catalogMissing) {
      product.catalogMissing = true;
      product.missingCatalogCodes = [
        ...new Set([
          ...(product.missingCatalogCodes || []),
          ...(candidate.product.missingCatalogCodes || [
            candidate.product.code,
          ]),
        ]),
      ];
    }
    if (!product.image) {
      product.image = candidate.product.image || candidate.product.localImage ||
        candidate.product.imageUrl || product.localImage || product.imageUrl;
      if (product.image && candidate.product.url) product.url = candidate.product.url;
    }
  }
  return collapsed;
}
