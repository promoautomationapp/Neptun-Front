import type { Product } from "../../domain/models";
import type { ImportRow } from "./importRowGroups";
import { excelDetailCell, excelDetailsColumn, splitExcelDetails } from "./excelDetailText";
export { splitExcelDetails } from "./excelDetailText";
import {
  createBundleOffer,
  importCode,
  resolveOfferProduct,
} from "./productBundles";
import { normalize, parsePrice } from "./utils";
import {
  applyBlackFridaySourceImage,
  blackFridaySourceOfferCode,
} from "./blackFridaySourceImages";
import { discardPreparedProductPhoto } from "./imageReview";
import { screenArtworkForPhotoChange, screenPhotoSource } from "./screenGeometry";
import { parseProductInstallmentCount } from "./productInstallment";
import {
  createCatalogProductUrlResolver,
  type ProductUrlResolver,
} from "../products/productUrls";

const catalogUrlResolvers = new WeakMap<
  Map<string, Product>,
  ProductUrlResolver
>();
function catalogUrlResolver(lookup: Map<string, Product>) {
  let resolve = catalogUrlResolvers.get(lookup);
  if (!resolve) {
    resolve = createCatalogProductUrlResolver(lookup.values());
    catalogUrlResolvers.set(lookup, resolve);
  }
  return resolve;
}

/** Optional mappings for ordinary price imports as well as positioned brochure imports. */
export interface ExcelProductColumns {
  nameCol?: number;
  detailsCol?: number;
  brandCol?: number;
  categoryCol?: number;
  warrantyCol?: number;
  imageCol?: number;
  headers?: readonly unknown[];
  codeCol?: number;
  priceCol?: number;
  regularCol?: number;
  setCol?: number;
  positionCol?: number;
  colorCol?: number;
  preferCatalogBrand?: boolean;
  preserveWorksheet?: boolean;
  discountCol?: number;
  savingsEuroCol?: number;
  installmentCountCol?: number;
}

function matchedCatalogBrand(product: Product | null) {
  const brand = (product?.excelSource?.preserveWorksheet
    ? product.excelSource.catalogBrand : product?.brand)?.trim();
  return brand && !/^(?:other|unknown|unbranded|n\/a|none|te tjera|-)$/i.test(normalize(brand))
    ? brand
    : undefined;
}

/** Keep the exact SKU's brand if the design is chosen after its worksheet. */
export function withImportedCatalogBrand(product: Product): Product {
  if (product.excelSource?.preserveWorksheet) return product;
  const members = product.bundleProducts?.map(withImportedCatalogBrand);
  const brands = new Map(
    members?.flatMap((member) => member.brand ? [[normalize(member.brand), member.brand] as const] : []),
  );
  const brand = members?.length
    ? [...brands.values()].join(" / ")
    : product.excelSource?.catalogBrand;
  if (product.brochureBrandManual || !brand) return members
    ? { ...product, bundleProducts: members }
    : product;
  return { ...product, brand, ...(members && { bundleProducts: members }) };
}

export function inferExcelProductColumns(headers: readonly unknown[]) {
  const find = (pattern: RegExp) =>
    headers.findIndex((value) =>
      pattern.test(
        normalize(String(value ?? ""))
          .replace(/[\s_-]+/g, " ")
          .trim(),
      ),
    );
  return {
    nameCol: find(
      /^(?:description|product name|item name|name|emri|emri i produktit|pershkrimi|artikull)$/,
    ),
    detailsCol: excelDetailsColumn(headers),
    brandCol: find(/^(?:brand|brands|brendi|marka)$/),
    categoryCol: find(
      /^(?:category|category path|main cat|kategoria|kategori)$/,
    ),
    warrantyCol: find(/garanci|warranty/),
    imageCol: find(/^(?:image|image url|photo|photo url|foto|fotografia)$/),
    discountCol: find(/^(?:discount(?: \(?(?:percent|percentage|%)\)?)?|zbritj[ae](?:\s*\(?(?:percent|percentage|perqindje|perqind|%)\)?)?)$/),
    savingsEuroCol: find(/^(?:zbritj[ae] \(?(?:euro|eur|€)\)?|kurs(?:e|im|imi|ime|eni)?(?:\s*\(?(?:euro|eur|€|discount)\)?)?|savings \(?(?:euro|eur|€|amount)\)?|discount amount)$/),
    installmentCountCol: find(/^(?:(?:(?:no|nr)\.?|number)\s+(?:of\s+)?installments?|installments?(?: count| months)?|numri i kesteve|nr\.? i kesteve|kestet?)$/),
    headers,
  };
}

function cell(row: ImportRow, column: number | undefined) {
  return column !== undefined && column >= 0
    ? String(row[column] ?? "").trim()
    : "";
}

function worksheetInstallmentCount(row: ImportRow, columns: ExcelProductColumns) {
  const column = columns.installmentCountCol ??
    inferExcelProductColumns(columns.headers ?? []).installmentCountCol;
  return parseProductInstallmentCount(cell(row, column));
}

export function worksheetSavingsCells(row: ImportRow, columns: ExcelProductColumns) {
  const headings = inferExcelProductColumns(columns.headers || []);
  return {
    amount: cell(row, columns.savingsEuroCol ?? headings.savingsEuroCol),
    percentage: cell(row, columns.discountCol ?? headings.discountCol),
  };
}

export function worksheetSavingsType(cells: ReturnType<typeof worksheetSavingsCells>) {
  if (cells.amount) return "amount";
  if (cells.percentage) return "percentage";
}

export function worksheetSavings(
  row: ImportRow,
  columns: ExcelProductColumns,
  regular: Product["regular"],
  sale: Product["sale"] | null,
): Partial<Product> {
  if (!columns.preserveWorksheet) return {};
  const cells = worksheetSavingsCells(row, columns);
  // Preserve the worksheet's choice of unit. The offer prices determine the value.
  const type = worksheetSavingsType(cells);
  const listPrice = Number(regular);
  const offerPrice = Number(sale);
  const difference = Math.round((listPrice - offerPrice) * 100) / 100;
  const value = type === "percentage" ? Math.round((difference / listPrice) * 100) : difference;
  return {
    brochureSavings: type && offerPrice > 0 && value > 0 && Number.isFinite(value)
      ? { type, regular: listPrice, sale: offerPrice, value }
      : undefined,
    brochureSavingsManual: undefined,
  };
}

/** Earlier imports copied the raw Excel amount onto the badge. Explicit
 * manual adjustments keep their chosen value, even if it matches the sheet. */
export function brochureSavingsOverride(product: Pick<Product, "brochureSavings" | "brochureSavingsManual" | "excelSource">) {
  const source = product.brochureSavings;
  const cells = product.excelSource?.cells;
  if (!source || !cells || product.brochureSavingsManual) return source;
  const raw = worksheetSavingsCells(Object.values(cells), { headers: Object.keys(cells) })[source.type];
  const value = parsePrice(raw.replace(/%\s*$/, ""));
  if ((source.type === "percentage" ? Math.abs(value) : value) === source.value)
    return undefined;
  return source;
}

/** Keeps the worksheet's facts without inferring or inventing specifications. */
export function excelRowProduct(
  row: ImportRow,
  code: string,
  catalogProduct: Product | null,
  columns: ExcelProductColumns,
  rowNumber: number,
): Product | null {
  if (!code && !catalogProduct) return null;
  const name = cell(row, columns.nameCol);
  const details = splitExcelDetails(cell(row, columns.detailsCol), columns.preserveWorksheet);
  const excluded = new Set(
    Object.entries(columns).flatMap(([key, value]) =>
      key.endsWith("Col") && typeof value === "number" && value >= 0
        ? [value]
        : [],
    ),
  );
  const facts: Record<string, string> = {};
  const cells: Record<string, string> = {};
  const headings =
    columns.headers || row.map((_, index) => `Column ${index + 1}`);
  headings.forEach((heading, index) => {
    const value = String(row[index] ?? "").trim();
    const key = String(heading ?? "").trim() || `Column ${index + 1}`;
    if (value) cells[key] = value;
    if (
      value &&
      !/^#(?:DIV\/0!|VALUE!|REF!|N\/A|NAME\?|NUM!|NULL!)/.test(value) &&
      !excluded.has(index) &&
      !/^Column \d+$/i.test(key) &&
      !/price|cmim|qmim|çmim|discount|zbritje|kurs|quantity|stock|inventory|subtotal|total|barcode|sku|position|pozicion|cost|\bgm\b|cogs|turnover|purchased|supplier|goods on|\bqty\b|installment|kest|validity|communication|facebook|instagram|newsletter|billbord|radio|portal|tvc|^index$/i.test(
        normalize(key),
      )
    )
      facts[key] = value;
  });
  for (const line of details) {
    const match = line.match(/^([^:]{1,80}):\s*(.+)$/);
    if (match?.[1] && match[2]) facts[match[1].trim()] = match[2].trim();
  }
  const catalogBrand = matchedCatalogBrand(catalogProduct);
  const sheetBrand = cell(row, columns.brandCol);
  const brand = (!columns.preserveWorksheet && columns.preferCatalogBrand && catalogBrand) || sheetBrand;
  const category = cell(row, columns.categoryCol);
  const warranty = cell(row, columns.warrantyCol);
  const image = cell(row, columns.imageCol);
  const regular = parsePrice(cell(row, columns.regularCol));
  const product: Product = {
    ...(catalogProduct || {}),
    code: catalogProduct?.code || code,
    name: name || catalogProduct?.name || code,
    ...(brand ? { brand } : {}),
    ...(category ? { category } : {}),
    ...(warranty ? { warranty } : {}),
    ...(image && /^https:\/\//i.test(image) ? { image } : {}),
    regular: regular > 0 ? regular : (catalogProduct?.regular ?? null),
    ...(Object.keys(facts).length
      ? { specs: { ...catalogProduct?.specs, ...facts } }
      : {}),
    excelSource: {
      row: rowNumber,
      cells,
      ...(catalogBrand && { catalogBrand }),
      ...(columns.preserveWorksheet && {
        preserveWorksheet: true,
        separateAnnotations: true,
        namedFinishes: true,
        refineCutout: true,
        sheetBrand,
        finish: cell(row, columns.colorCol) || undefined,
      }),
      ...(details.length && columns.detailsCol !== undefined && {
        detailsHeader: String(headings[columns.detailsCol] ?? "").trim() || `Column ${columns.detailsCol + 1}`,
      }),
    },
    ...(!catalogProduct
      ? { catalogMissing: true, missingCatalogCodes: [code] }
      : {}),
  };
  const sourceDetails = details.length || columns.preserveWorksheet
    ? details : splitExcelDetails(excelDetailCell(product));
  if (sourceDetails.length || columns.preserveWorksheet) product.brochureDetails = sourceDetails;
  if (image && /^https:\/\//i.test(image) && image !== catalogProduct?.image)
    Object.assign(
      product,
      discardPreparedProductPhoto({ ...product, aiOriginalImage: "", image }),
    );
  applyBlackFridaySourceImage(product, image, {
    hasDetails: sourceDetails.length > 0,
    hasWarranty: Boolean(warranty),
    useCatalogBrand: Boolean(columns.preferCatalogBrand && catalogBrand),
    preserveWorksheet: columns.preserveWorksheet,
  });
  if (catalogProduct && product.screenArtwork)
    product.screenArtwork = screenArtworkForPhotoChange(
      product.screenArtwork, screenPhotoSource(catalogProduct), screenPhotoSource(product),
    );
  if (columns.preserveWorksheet) {
    product.brand = sheetBrand;
    product.warranty = warranty;
    const installmentCount = worksheetInstallmentCount(row, columns);
    if (installmentCount === undefined) delete product.brochureInstallmentCount;
    else product.brochureInstallmentCount = installmentCount;
    if (!sheetBrand && catalogBrand) {
      product.brandLogo = catalogProduct?.brandLogo;
      product.brandImageUrl = catalogProduct?.brandImageUrl;
    } else if (!sheetBrand || normalize(sheetBrand) !== normalize(catalogBrand || "")) {
      delete product.brandLogo;
      delete product.brandImageUrl;
    }
    delete product.brochureSavings;
    delete product.savingMode;
  }
  return product;
}

/** A multi-code cell stays one offer; missing members use the same Excel row as evidence. */
export function resolveExcelOffer(
  code: string,
  row: ImportRow,
  lookup: Map<string, Product>,
  columns: ExcelProductColumns,
  rowNumber: number,
): ReturnType<typeof resolveOfferProduct> {
  const resolveUrl = catalogUrlResolver(lookup);
  const rowProduct = (...args: Parameters<typeof excelRowProduct>) => {
    const product = excelRowProduct(...args);
    if (!product) return null;
    const url = resolveUrl(product);
    return url ? { ...product, url } : product;
  };
  const sourceCode = blackFridaySourceOfferCode(cell(row, columns.imageCol));
  if (sourceCode && importCode(sourceCode) === importCode(code))
    return {
      product: rowProduct(
        row,
        code,
        lookup.get(importCode(code)) || null,
        columns,
        rowNumber,
      ),
      codes: [code],
      missingCodes: [],
      bundle: false,
    };
  const resolved = resolveOfferProduct(code, lookup);
  if (!resolved.bundle)
    return {
      ...resolved,
      product: rowProduct(row, code, resolved.product, columns, rowNumber),
    };
  const members = resolved.codes.map((memberCode) => {
    const catalogProduct = lookup.get(importCode(memberCode)) || null;
    // The row's regular price describes the entire offer, never each member.
    return rowProduct(
      row,
      memberCode,
      catalogProduct,
      {
        ...columns,
        regularCol: -1,
        ...(catalogProduct ? { nameCol: -1 } : {}),
      },
      rowNumber,
    );
  });
  if (members.some((member) => !member)) return resolved;
  const product = createBundleOffer(
    members.filter((member): member is Product => Boolean(member)),
  );
  const regular = parsePrice(cell(row, columns.regularCol));
  if (regular > 0) product.regular = regular;
  else if (product.catalogMissing && !(Number(product.regular) > 0))
    product.regular = null;
  const name = cell(row, columns.nameCol);
  if (name) product.name = name;
  const source = members.find((member) => member?.excelSource)?.excelSource;
  if (source) product.excelSource = source;
  if (columns.preserveWorksheet) {
    const installmentCount = worksheetInstallmentCount(row, columns);
    if (installmentCount !== undefined) product.brochureInstallmentCount = installmentCount;
  }
  return { ...resolved, product, missingCodes: [] };
}
