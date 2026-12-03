import type { Product } from "../../domain/models";
import {
  catalogDetailFacts,
  detailPlainText,
  savedDetailEntries,
} from "./detailFacts";

const warrantyLabel = /garanc|warrant|guarantee/i;

export function warrantyDuration(value: unknown) {
  const input = detailPlainText(value);
  const label = input.match(/^([^:]+):\s*(.+)$/s);
  const text = label && warrantyLabel.test(label[1]!) ? label[2]!.trim() : input;
  // Numeric values in the dedicated warranty field mean years, as in the
  // workbook's “Vitet e Garancionit” column.
  const match = (/^\d+$/.test(text) ? `${text} years` : text).match(
    /^(\d+(?:[.,]\d+)?)\s*(muaj|months?|vit(?:e)?|vjet|years?)(?:\s*(?:garanc\w*|warranty|guarantee))?$/i,
  );
  if (!match) return null;
  const amount = Number((match[1] ?? "").replace(",", "."));
  if (!Number.isInteger(amount) || amount <= 0) return null;
  const months = /^(vit|vjet|year)/i.test(match[2] ?? "")
    ? amount * 12
    : amount;
  if (months % 12 === 0) {
    const count = months / 12;
    return { count, unit: count === 1 ? "VIT" : "VITE", months };
  }
  return { count: months, unit: "MUAJ", months };
}

function warrantyFact(key: unknown, value: unknown) {
  const plain = detailPlainText(value);
  if (!warrantyLabel.test(`${detailPlainText(key)} ${plain}`)) return null;
  return warrantyDuration(
    /^\d+$/.test(plain) && /muaj|month/i.test(String(key)) ? `${plain} months` : plain,
  ) || (warrantyLabel.test(plain)
    ? warrantyDuration(plain.match(/\b\d+\s*(?:muaj|months?|vit(?:e)?|vjet|years?)\b/i)?.[0])
    : null);
}

export function isWarrantyDetail(key: unknown, value: unknown) {
  return Boolean(warrantyFact(key, value));
}

/** Excel imports may carry the warranty among detail rows rather than in the
 * catalog's warranty field. Extract one source-backed value before laying out
 * the detail strip, keeping its original source row available in the editor. */
export function productWarranty(product: Partial<Product>) {
  const saved = savedDetailEntries(product) || [];
  const reusedKey = saved.some(([key, text]) => key === "__warranty" && !isWarrantyDetail(key, text));
  if (product.hideWarranty || (!reusedKey && product.detailBlockPlacements?.__warranty?.hidden))
    return null;
  const selected = saved.find(([key, text]) =>
    isWarrantyDetail(key, text) && product.detailBlockPlacements?.[key]?.hidden !== true,
  );
  if (selected) return warrantyFact(...selected);
  const explicit = warrantyDuration(product.warranty);
  if (explicit) return explicit;
  if (product.excelSource?.preserveWorksheet) return null;
  const facts = [
    ...catalogDetailFacts(product).map(({ key, value }) => [key, value]),
    ...Object.entries(product.excelSource?.cells || {}),
  ];
  for (const [key, text] of facts) {
    if (product.detailBlockPlacements?.[String(key)]?.hidden) continue;
    const duration = warrantyFact(key, text);
    if (duration) return duration;
  }
  return null;
}

export function warrantyText(value: unknown, language = "sq") {
  const duration = warrantyDuration(value);
  if (!duration) return "";
  if (language === "en") {
    const years = duration.months % 12 === 0;
    return `${duration.count} ${years ? (duration.count === 1 ? "year" : "years") : duration.count === 1 ? "month" : "months"}`;
  }
  return `${duration.count} ${duration.unit.toLowerCase()}`;
}
