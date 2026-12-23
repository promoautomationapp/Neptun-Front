import { brochureSavingsOverride } from "./excelProducts";
import type { Campaign, Product } from "../../domain/models";
import { coverProducts, type BrochurePage } from "./campaignPages";
import {
  inferBrochureColumns,
  type BrochureImportColumns,
} from "./brochureImport";
import { correctionSaleColumn } from "./brochureCorrections";
import { bannerOffers } from "./pageBanners";
import type { ImportRow } from "./importRowGroups";
import { savingModeFor } from "./offerStyles";
import { parsePrice } from "./utils";

export interface SavingsWarning {
  type: "amount" | "percentage";
  code: string;
  name: string;
  value: number | string;
  expected: number;
  row?: number;
  page?: number;
}

const round = (value: number, digits = 2) => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

function mismatch(
  type: SavingsWarning["type"],
  value: number | string,
  regular: number,
  sale: number,
  offer: Pick<SavingsWarning, "code" | "name" | "row" | "page">,
  percentDigits = 0,
): SavingsWarning[] {
  if (![regular, sale].every(Number.isFinite) || regular <= 0 || sale <= 0)
    return [];
  const difference = Math.max(0, round(regular - sale));
  const expected =
    type === "amount" ? difference : (difference / regular) * 100;
  // Percentages may be deliberately rounded to the nearest whole percent
  // or to the number of decimals actually printed or supplied in Excel.
  const digits = type === "amount" ? 2 : percentDigits;
  if (
    typeof value === "number" &&
    round(value, digits) === round(expected, digits)
  )
    return [];
  return [{ ...offer, type, value, expected: round(expected, digits) }];
}

function percentPrecision(value: string) {
  return Math.min(2, value.match(/[.,](\d+)\s*%?\s*$/)?.[1]?.length ?? 0);
}

export function worksheetSavingsWarnings(
  rows: readonly ImportRow[],
  columns: BrochureImportColumns,
  rowOffset: number,
): SavingsWarning[] {
  return rows.flatMap((row, index) => {
    const code = String(row[columns.codeCol] ?? "").trim();
    const name = String(row[columns.nameCol] ?? "").trim();
    if (!code && !name) return [];
    const offer = { code, name, row: rowOffset + index };
    const regular = parsePrice(row[columns.regularCol]);
    const sale = parsePrice(row[columns.priceCol]);
    const amount = String(row[columns.savingsEuroCol ?? -1] ?? "").trim();
    const percent = String(row[columns.discountCol ?? -1] ?? "").trim();
    const parsedAmount = parsePrice(amount);
    const parsedPercent = Math.abs(parsePrice(percent.replace(/%\s*$/, "")));
    return [
      ...(amount
        ? mismatch(
            "amount",
            Number.isFinite(parsedAmount) ? parsedAmount : amount,
            regular,
            sale,
            offer,
          )
        : []),
      ...(percent
        ? mismatch(
            "percentage",
            Number.isFinite(parsedPercent) ? parsedPercent : percent,
            regular,
            sale,
            offer,
            percentPrecision(percent),
          )
        : []),
    ];
  });
}

export function savedWorksheetSavingsWarnings(
  products: readonly Product[],
): SavingsWarning[] {
  const result = new Map<string, SavingsWarning>();
  function review(product: Product, page?: number) {
    const source = product.excelSource;
    if (source) {
      const headers = Object.keys(source.cells);
      const columns = {
        ...inferBrochureColumns(headers),
        priceCol: correctionSaleColumn(headers),
        codeCol: headers.findIndex((header) =>
          /^(?:kodi|kodi i produktit|code|product code|item code|sku|barcode)$/i.test(
            header.trim(),
          ),
        ),
      };
      const values = Object.values(source.cells);
      const code = String(values[columns.codeCol] || product.code);
      if (columns.codeCol < 0) {
        columns.codeCol = values.length;
        values.push(code);
      }
      for (const warning of worksheetSavingsWarnings(
        [values],
        columns,
        source.row,
      ))
        result.set(
          JSON.stringify([source.row, code, warning.type, warning.value]),
          {
            ...warning,
            page,
            name: warning.name || product.name,
          },
        );
    }
    for (const member of product.bundleProducts || []) review(member, page);
  }
  for (const product of products) review(product, product.brochurePage);
  return [...result.values()];
}

export function brochureBadgeSavingsWarnings(
  campaign: Campaign,
  pages: readonly BrochurePage[],
  indexes: readonly number[],
): SavingsWarning[] {
  return indexes.flatMap((index) => {
    const pageKey =
      index === 0 ? "cover" : `product-${pages[index - 1]?.index}`;
    const products =
      index === 0
        ? coverProducts(campaign)
        : (pages[index - 1]?.products ?? []);
    const banners = (campaign.pageArtworks?.[pageKey] || [])
      .filter(
        (layer) =>
          !layer.hidden &&
          layer.opacity !== 0 &&
          layer.productBanner?.layout !== "image-only",
      )
      .flatMap(bannerOffers)
      .map(({ offer }) => offer);
    return [...products, ...banners].flatMap((product) => {
      const source = brochureSavingsOverride(product);
      if (
        !source ||
        savingModeFor(campaign, product) !== source.type ||
        ("brochureContentPlacement" in product &&
          product.brochureContentPlacement?.saving?.hidden) ||
        ![product.regular, product.sale].every((price) => Number(price) > 0) ||
        Number(product.regular) <= Number(product.sale) ||
        source.regular !== Number(product.regular) ||
        source.sale !== Number(product.sale)
      )
        return [];
      return mismatch(
        source.type,
        round(source.value),
        source.regular,
        source.sale,
        { code: product.code, name: product.name, page: index + 1 },
        percentPrecision(String(round(source.value))),
      );
    });
  });
}
