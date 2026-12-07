import type { Product } from "../../domain/models";
import { WORKSHEET_DETAIL_LIMIT } from "./excelDetailText";
import { importedColor } from "./importedColorVariants";
import { worksheetScreenSize } from "./tvSpecs";
import { normalize } from "./utils";

// Keep the SKU and original name intact for catalog searches and later edits.
export function worksheetFinish(product: Product) {
  if (!product.excelSource?.separateAnnotations || product.bundleProducts?.length ||
      (product.brochureVariants?.length ?? 0) > 1) return null;
  const name = product.name.trim();
  const base = name.replace(/\s*\(demo\)$/i, "").trim().replace(/[(\[]([^()[\]]+)[)\]]$/, " $1").trim();
  const color = importedColor(base);
  if (color && normalize(base).endsWith(color.name)) {
    const caption = base.slice(0, -color.name.length).replace(/[\s,|/–—-]+$/, "");
    if (caption && normalize(caption) !== normalize(product.brand || "") &&
        color.name !== "kafe")
      return { color, caption };
  }
  const explicit = importedColor(product.excelSource.finish);
  return explicit ? { color: explicit, caption: name } : null;
}

export function worksheetDetailKeys(product: Product, rows: [string, string][]) {
  const eligible = product.excelSource?.separateAnnotations
    ? rows.filter(([, text]) => !worksheetScreenSize(product, text))
    : rows;
  return new Set(eligible.slice(0, WORKSHEET_DETAIL_LIMIT).map(([key]) => key));
}
