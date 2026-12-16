import type { Campaign, Product } from "../../domain/models";
import { bannerOffers } from "./pageBanners";
import { brochureColorVariantProducts } from "./campaignColorVariants";
import { inferBrochureColumns, parseBrochurePosition } from "./brochureImport";
import type { BrochureImportColumns } from "./brochureImport";
import { isStructuredDetailRow } from "./detailFacts";
import { splitExcelDetails } from "./excelDetailText";
import {
  collapseImportedColorVariants,
  displayVariantName,
  productImportColor,
  worksheetModel,
} from "./importedColorVariants";
import type { ImportRow } from "./importRowGroups";
import { importCode } from "./productBundles";
import { parseProductInstallmentCount } from "./productInstallment";
import { normalize, parsePrice } from "./utils";

const fields = [
  "nameCol",
  "brandCol",
  "colorCol",
  "regularCol",
  "priceCol",
  "installmentCountCol",
  "detailsCol",
  "warrantyCol",
] as const;
type Field = (typeof fields)[number];
type Cell = { header: string; value: string };
type SheetCells = Partial<Record<Field, Cell>>;
type SheetRow = { cells: SheetCells; position?: string; isSet: boolean };

export interface BrochureCorrectionSheet {
  rows: readonly ImportRow[];
  columns: BrochureImportColumns;
}

export interface BrochureCorrection {
  key: string;
  index: number;
  before: Product;
  after: Product;
  changes: { field: string; before?: string; after?: string }[];
}

const labels: Record<Field, string> = {
  nameCol: "Product name",
  brandCol: "Brand",
  colorCol: "Color",
  regularCol: "Regular price",
  priceCol: "Sale price",
  installmentCountCol: "Number of installments",
  detailsCol: "Product details",
  warrantyCol: "Warranty",
};

const heading = (value: unknown) =>
  normalize(String(value ?? ""))
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function correctionSaleColumn(headers: readonly unknown[]) {
  return headers.findIndex((header) =>
    /^(?:(?:new (?:sale )?|promo(?:tion)? |sale |offer |campaign |discounted |special )?price|[cq]mimi? (?:happy|ri|me zbritje|i (?:ri|ofert(?:es|e)?)))(?: eur| euro)?$/.test(
      heading(header),
    ),
  );
}

function worksheetRows({ rows, columns }: BrochureCorrectionSheet) {
  const byCode = new Map<string, SheetRow[]>();
  const headers = columns.headers || [];
  for (const row of rows) {
    const code = importCode(row[columns.codeCol]);
    if (!code) continue;
    const cells: SheetCells = {};
    for (const field of fields) {
      const column = columns[field];
      if (column == null || column < 0 || column === columns.codeCol) continue;
      const value = String(row[column] ?? "").trim();
      if (
        value &&
        !/^#(?:DIV\/0!|N\/A|REF!|VALUE!|NAME\?|NUM!|NULL!)$/.test(value)
      )
        cells[field] = {
          header: String(headers[column] || `Column ${column + 1}`),
          value,
        };
    }
    const position = parseBrochurePosition(row[columns.positionCol]);
    if (position?.banner || !Object.keys(cells).length) continue;
    const isSet = normalize(String(row[columns.setCol ?? -1] ?? "")) === "set";
    const values = byCode.get(code) || [];
    values.push({ cells, position: position?.label, isSet });
    byCode.set(code, values);
  }
  return byCode;
}

function originalPosition(product: Product) {
  const source = Object.entries(product.excelSource?.cells || {}).find(
    ([name]) =>
      /^(?:(?:brochure|leaflet|page) position|position|pozicioni|renditja)$/.test(
        heading(name),
      ),
  );
  return parseBrochurePosition(source?.[1])?.label;
}

function findRow(
  rows: Map<string, SheetRow[]>,
  product: Product,
  code: string,
  repeated: boolean,
) {
  const matches = rows.get(importCode(code));
  if (!matches?.length) return;
  if (matches.length === 1 && !repeated) return matches[0];
  const position = originalPosition(product);
  const atPosition =
    position && matches.filter((row) => row.position === position);
  if (atPosition && atPosition.length === 1) return atPosition[0];
  const first = JSON.stringify(matches[0]);
  if (!repeated && matches.every((row) => JSON.stringify(row) === first))
    return matches[0];
}

function variantColor(product: Product, name: string, explicit?: string) {
  return productImportColor(
    {
      ...product,
      name,
      specs: undefined,
      brochureDetails: undefined,
      excelSource: product.excelSource && {
        ...product.excelSource,
        finish: undefined,
      },
    },
    explicit,
  );
}

function originalCells(product: Product, incoming: SheetCells) {
  const entries = Object.entries(product.excelSource?.cells || {});
  const headers = entries.map(([header]) => header);
  const columns = {
    ...inferBrochureColumns(headers),
    priceCol: correctionSaleColumn(headers),
  };
  const cells: SheetCells = {};
  for (const field of fields) {
    const next = incoming[field];
    const entry =
      (next &&
        entries.find(([header]) => heading(header) === heading(next.header))) ||
      entries[columns[field] ?? -1];
    if (entry) cells[field] = { header: entry[0], value: entry[1] };
  }
  return cells;
}

function positivePrice(value: unknown) {
  const price = parsePrice(value);
  return Number.isFinite(price) && price > 0
    ? Math.round(price * 100) / 100
    : undefined;
}

function recordCell(product: Product, field: Field, next: Cell, prior?: Cell) {
  const source = product.excelSource || { row: 0, cells: {} };
  const cells = { ...source.cells };
  if (prior && prior.header !== next.header) delete cells[prior.header];
  cells[next.header] = next.value;
  product.excelSource = {
    ...source,
    cells,
    ...(field === "brandCol" && { sheetBrand: next.value }),
    ...(field === "colorCol" && { finish: next.value }),
    ...(field === "detailsCol" && { detailsHeader: next.header }),
  };
}

interface CorrectionWork {
  changes: BrochureCorrection["changes"];
  protectedFields: Set<string>;
  protectPrices: boolean;
}

function editRow(
  product: Product,
  row: SheetRow,
  work: CorrectionWork,
): Product {
  const next = { ...product };
  const previous = originalCells(product, row.cells);
  const same = (a?: string, b?: string) =>
    (a || "").trim() === (b || "").trim();
  function apply(
    field: Field,
    current: string | undefined,
    protectedEdit: boolean,
    edit: (value: string) => void,
  ) {
    const cell = row.cells[field];
    if (
      !cell ||
      same(cell.value, previous[field]?.value) ||
      same(cell.value, current)
    )
      return;
    if (protectedEdit) {
      work.protectedFields.add(labels[field]);
      return;
    }
    edit(cell.value);
    recordCell(next, field, cell, previous[field]);
    work.changes.push({
      field: labels[field],
      before: current,
      after: cell.value,
    });
  }
  const oldName = previous.nameCol?.value;
  const oldCaption =
    oldName && worksheetModel({ ...product, name: oldName }).caption;
  apply(
    "nameCol",
    product.name,
    Boolean(
      product.name &&
      product.name !== product.excelSource?.placeholderName &&
      !same(product.name, oldName) &&
      !same(product.name, oldCaption),
    ),
    (value) => {
      next.name = value;
      if (next.excelSource?.placeholderName)
        next.excelSource = { ...next.excelSource, placeholderName: undefined };
    },
  );
  const oldBrand = product.excelSource?.sheetBrand ?? previous.brandCol?.value;
  apply(
    "brandCol",
    product.brand,
    Boolean(
      product.brochureBrandManual ||
      (product.brand &&
        !same(product.brand, oldBrand) &&
        normalize(product.brand) !==
          normalize(product.excelSource?.catalogBrand || "")),
    ),
    (value) => {
      if (normalize(next.brand || "") !== normalize(value)) {
        delete next.brandLogo;
        delete next.brandImageUrl;
      }
      next.brand = value;
    },
  );
  apply("colorCol", product.excelSource?.finish, false, () => {});
  apply(
    "warrantyCol",
    product.warranty,
    Boolean(
      product.warranty && !same(product.warranty, previous.warrantyCol?.value),
    ),
    (value) => (next.warranty = value),
  );

  const priorDetails = splitExcelDetails(
    previous.detailsCol?.value,
    product.excelSource?.preserveWorksheet,
  );
  const currentDetails = product.brochureDetails || [];
  const positionedDetails = currentDetails.some((item, index) =>
    Boolean(
      product.detailBlockPlacements?.[
        isStructuredDetailRow(item) ? item.key : String(index)
      ],
    ),
  );
  apply(
    "detailsCol",
    currentDetails
      .map((item) => (typeof item === "string" ? item : item.text))
      .join("\n"),
    Boolean(
      product.autoSpecsDisabled ||
      product.brochureDetailOrderManual ||
      positionedDetails ||
      (currentDetails.length &&
        (currentDetails.length !== priorDetails.length ||
          currentDetails.some((item, index) =>
            isStructuredDetailRow(item)
              ? item.manual || item.text !== priorDetails[index]
              : item !== priorDetails[index],
          ))),
    ),
    (value) => {
      next.brochureDetails = splitExcelDetails(
        value,
        product.excelSource?.preserveWorksheet,
      ).map((text, index) => {
        const row = currentDetails[index];
        return isStructuredDetailRow(row) ? { ...row, text } : text;
      });
    },
  );

  const regular = positivePrice(product.regular);
  const sale = positivePrice(product.sale);
  function plannedPrice(field: "priceCol" | "regularCol", current?: number) {
    const value = positivePrice(row.cells[field]?.value);
    const baseline = positivePrice(previous[field]?.value);
    if (value === undefined || value === current || value === baseline)
      return current;
    if (work.protectPrices || (current !== undefined && current !== baseline)) {
      work.protectedFields.add(labels[field]);
      return current;
    }
    return value;
  }
  const nextRegular = plannedPrice("regularCol", regular);
  const nextSale = plannedPrice("priceCol", sale);
  if (nextRegular !== regular || nextSale !== sale) {
    if (
      nextRegular !== undefined &&
      nextSale !== undefined &&
      nextSale > nextRegular
    ) {
      work.protectedFields.add("Prices above regular");
    } else {
      for (const [field, property, before, after] of [
        ["regularCol", "regular", regular, nextRegular],
        ["priceCol", "sale", sale, nextSale],
      ] as const) {
        if (before === after || after === undefined) continue;
        next[property] = after;
        recordCell(next, field, row.cells[field]!, previous[field]);
        work.changes.push({
          field: labels[field],
          before: before?.toFixed(2),
          after: after.toFixed(2),
        });
      }
      if (
        nextRegular !== undefined &&
        nextSale !== undefined &&
        nextSale <= nextRegular
      )
        next.confirmedAboveRegular = false;
    }
  }

  const count = parseProductInstallmentCount(
    row.cells.installmentCountCol?.value,
  );
  const oldCount = parseProductInstallmentCount(
    previous.installmentCountCol?.value,
  );
  if (
    count &&
    count !== oldCount &&
    count !== product.brochureInstallmentCount
  ) {
    if (
      work.protectPrices ||
      (product.brochureInstallmentCount !== undefined &&
        product.brochureInstallmentCount !== oldCount)
    )
      work.protectedFields.add(labels.installmentCountCol);
    else {
      next.brochureInstallmentCount = count;
      recordCell(
        next,
        "installmentCountCol",
        row.cells.installmentCountCol!,
        previous.installmentCountCol,
      );
      work.changes.push({
        field: labels.installmentCountCol,
        before: product.brochureInstallmentCount?.toString(),
        after: String(count),
      });
    }
  }
  return next;
}

function correctedBundleColors(
  product: Product,
  members: Product[],
  rows: Array<SheetRow | undefined>,
  work: CorrectionWork,
) {
  if (
    !product.setSourceRows?.length ||
    members.length < 2 ||
    rows.some((row) => !row || row.isSet) ||
    product.bundleProducts?.some((member) => member.bundleProducts?.length) ||
    !work.changes.some(
      ({ field }) => field === labels.nameCol || field === labels.colorCol,
    )
  )
    return;
  const positions = rows.map(
    (row, index) => row?.position || originalPosition(members[index]!),
  );
  if (!positions[0] || positions.some((position) => position !== positions[0]))
    return;

  const prices = members.map((member, index) => {
    const original = originalCells(member, rows[index]!.cells);
    return {
      regular:
        positivePrice(rows[index]?.cells.regularCol?.value) ??
        positivePrice(original.regularCol?.value),
      sale:
        positivePrice(rows[index]?.cells.priceCol?.value) ??
        positivePrice(original.priceCol?.value),
    };
  });
  const first = prices[0]!;
  if (
    !first.sale ||
    !first.regular ||
    first.sale > first.regular ||
    prices.some(
      (price) => price.sale !== first.sale || price.regular !== first.regular,
    )
  )
    return;
  const choices = collapseImportedColorVariants(
    members.map((member, index) => ({
      product: member,
      color: productImportColor(member, rows[index]?.cells.colorCol?.value),
      ...first,
    })),
    true,
  );
  const corrected = choices[0]?.product;
  if (
    choices.length !== 1 ||
    !corrected?.brochureVariants?.length ||
    corrected.brochureVariants.length < members.length
  )
    return;

  const priorPrices = product.bundleProducts!.map((member) =>
    originalCells(member, {}),
  );
  const sum = (field: "regularCol" | "priceCol") => {
    const numbers = priorPrices.map((cells) =>
      positivePrice(cells[field]?.value),
    );
    return numbers.every((value): value is number => value !== undefined)
      ? Math.round(numbers.reduce((total, value) => total + value, 0) * 100) /
          100
      : undefined;
  };
  const manualPhotos =
    product.productArtworks?.some(
      (item) =>
        item.type === "bundle-product" &&
        (item.manualPlacement ||
          item.hidden ||
          item.rotation ||
          item.opacity !== undefined ||
          item.usesPrimaryImage),
    ) || members.some((member) => member.brochureImageManual);
  if (
    manualPhotos ||
    work.protectPrices ||
    product.name !==
      product.bundleProducts!.map((member) => member.name).join(" & ") ||
    (positivePrice(product.regular) !== sum("regularCol") &&
      positivePrice(product.regular) !== first.regular) ||
    (positivePrice(product.sale) !== sum("priceCol") &&
      positivePrice(product.sale) !== first.sale)
  ) {
    work.protectedFields.add("Colors or a set?");
    return;
  }
  const next = {
    ...product,
    code: product.code,
    name: corrected.name,
    regular: first.regular,
    sale: first.sale,
    confirmedAboveRegular: false,
    category: corrected.category,
    subcategory: corrected.subcategory,
    categoryPath: corrected.categoryPath,
    url: product.url || corrected.url,
    excelSource: corrected.excelSource,
    brochureVariants: corrected.brochureVariants,
    ...(product.productArtworks && {
      productArtworks: product.productArtworks.filter(
        (item) => item.type !== "bundle-product",
      ),
    }),
  };
  delete next.bundleProducts;
  delete next.bundleCodes;
  delete next.brochureSharedBundleDetails;
  delete next.setSourceRows;
  work.changes = work.changes.filter(
    ({ field }) => field !== labels.nameCol && field !== labels.colorCol,
  );
  work.changes.push({
    field: "Offer grouping",
    before: product.name,
    after: `${corrected.name} · ${corrected.brochureVariants
      .map((variant) => variant.color?.name)
      .filter(Boolean)
      .join(", ")}`,
  });
  if (positivePrice(product.sale) !== first.sale)
    work.changes.push({
      field: labels.priceCol,
      before: positivePrice(product.sale)?.toFixed(2),
      after: first.sale.toFixed(2),
    });
  if (positivePrice(product.regular) !== first.regular)
    work.changes.push({
      field: labels.regularCol,
      before: positivePrice(product.regular)?.toFixed(2),
      after: first.regular.toFixed(2),
    });
  return next;
}

/** Plan changes against the worksheet values originally imported into each card.
 * Only this product list is writable. No layout or photo pipeline is involved. */
export function planBrochureCorrections(
  campaign: Pick<Campaign, "products" | "pageArtworks">,
  sheet: BrochureCorrectionSheet,
) {
  const byCode = worksheetRows(sheet);
  const display = brochureColorVariantProducts(campaign.products);
  const protectedPrices = new Set(
    Object.values(campaign.pageArtworks || {}).flatMap((artworks) =>
      artworks.flatMap((artwork) =>
        bannerOffers(artwork).flatMap(({ offer }) =>
          Number(offer.sale) > 0 ? [] : [importCode(offer.code)],
        ),
      ),
    ),
  );
  const updates: BrochureCorrection[] = [];
  const matchedCodes = new Set<string>();
  const protectedFields = new Set<string>();
  const codesFor = (product: Product) => [
    product.code,
    ...(product.bundleProducts || []).map((member) => member.code),
    ...(product.brochureVariants || []).flatMap(
      (variant) => variant.code || [],
    ),
  ];
  const occurrences = new Map<string, number>();
  for (const product of campaign.products) {
    for (const code of new Set(codesFor(product).map(importCode)))
      occurrences.set(code, (occurrences.get(code) || 0) + 1);
  }
  const readRow = (product: Product, code = product.code) => {
    const key = importCode(code);
    const row = findRow(byCode, product, code, (occurrences.get(key) || 0) > 1);
    if (!row && byCode.has(key)) protectedFields.add("Repeated product codes");
    return row;
  };
  for (const [index, product] of campaign.products.entries()) {
    const ownCode = importCode(product.code);
    const members = product.bundleProducts || [];
    const variants = product.brochureVariants || [];
    const matched = codesFor(product).filter((code) =>
      byCode.has(importCode(code)),
    );
    if (!matched.length) continue;
    for (const code of matched) matchedCodes.add(importCode(code));

    // A legacy card already grouped for display needs its existing grouping
    // resolved before a correction can change the underlying SKU records.
    const visible = display.find(
      (item) =>
        item.code === product.code &&
        item.brochurePage === product.brochurePage,
    );
    if (
      !visible ||
      visible.bundleProducts?.length !== product.bundleProducts?.length ||
      visible.brochureVariants?.length !== product.brochureVariants?.length
    ) {
      protectedFields.add("Offer grouping");
      continue;
    }
    const work: CorrectionWork = {
      changes: [],
      protectedFields,
      protectPrices: protectedPrices.has(ownCode),
    };
    const row = readRow(product);
    let next = row ? editRow(product, row, work) : { ...product };
    if (members.length) {
      const rows = members.map((member) => readRow(member));
      const revised = members.map((member, i) => {
        const row = rows[i];
        if (!row) return member;
        return editRow(member, row, { ...work, protectPrices: true });
      });
      next = correctedBundleColors(next, revised, rows, work) || {
        ...next,
        bundleProducts: revised,
      };
      if (
        next.bundleProducts?.length &&
        !row?.cells.nameCol &&
        product.name === members.map((member) => member.name).join(" & ")
      )
        next.name = revised.map((member) => member.name).join(" & ");
      if (!product.brochureBrandManual && !row?.cells.brandCol) {
        const brandList = (items: Product[]) =>
          [
            ...new Set(items.map((member) => member.brand).filter(Boolean)),
          ].join(" / ");
        if (
          (product.brand || "") === brandList(members) &&
          brandList(revised) !== product.brand
        ) {
          next.brand = brandList(revised);
          delete next.brandLogo;
          delete next.brandImageUrl;
        }
      }
    } else if (variants.length) {
      next.brochureVariants = variants.map((variant) => {
        if (!variant.code) return variant;
        const source = readRow(product, variant.code);
        if (!source) return variant;
        const previous =
          typeof variant.name === "string" ? variant.name : undefined;
        const name = source.cells.nameCol?.value || previous || next.name;
        const explicit = source.cells.colorCol?.value;
        if (name === previous && !explicit) return variant;
        const color = variantColor(next, name, explicit);
        const changedColor =
          color &&
          (color.name !== variant.color?.name ||
            color.hex !== variant.color?.hex);
        if (changedColor)
          work.changes.push({
            field: "Color",
            before: variant.color?.name,
            after: color.name,
          });
        if (previous && previous !== name)
          work.changes.push({
            field: "Color variant name",
            before: previous,
            after: name,
          });
        if (!changedColor && (!previous || name === previous)) return variant;
        return { ...variant, name, ...(color && { color }) };
      });
      if (next.name !== product.name && next.excelSource?.namedFinishes) {
        next.name = displayVariantName(
          worksheetModel(next).caption,
          productImportColor(next),
        );
      }
    }
    if (!work.changes.length) continue;
    if (
      next.name !== product.name ||
      next.brand !== product.brand ||
      work.changes.some(
        ({ field }) => field === "Color" || field === "Offer grouping",
      )
    )
      next.brochureKeepSlot = true;
    updates.push({
      key: JSON.stringify([
        product.code,
        product.excelSource?.row,
        product.brochurePage,
        product.brochureOrder,
      ]),
      index,
      before: product,
      after: next,
      changes: work.changes,
    });
  }
  return {
    updates,
    matched: matchedCodes.size,
    unmatched: byCode.size - matchedCodes.size,
    protectedFields: [...protectedFields],
  };
}

export function applyReviewedBrochureCorrections(
  draft: Pick<Campaign, "products" | "pageArtworks">,
  sheet: BrochureCorrectionSheet,
  selected: BrochureCorrection[],
) {
  const approved = new Map(
    selected.map((entry) => [entry.key, JSON.stringify(entry.changes)]),
  );
  let applied = 0;
  // Compare with the reviewed diff again. A changed field can be reviewed
  // in the next import without overwriting edits made after preview.
  for (const entry of planBrochureCorrections(draft, sheet).updates) {
    if (approved.get(entry.key) !== JSON.stringify(entry.changes)) continue;
    draft.products[entry.index] = entry.after;
    applied++;
  }
  return applied;
}
