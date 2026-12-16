import type { Product } from "../../domain/models";
import { WORKSHEET_DETAIL_LIMIT } from "./excelDetailText";
import { importedColor, namedFinish, worksheetModel } from "./importedColorVariants";
import { worksheetScreenSize } from "./tvSpecs";
import { normalize } from "./utils";

// Keep the SKU and original name intact for catalog searches and later edits.
export function worksheetFinish(product: Product) {
  if (!product.excelSource?.separateAnnotations || product.bundleProducts?.length) return null;
  if ((product.brochureVariants?.length ?? 0) > 1) {
    if (!product.excelSource.namedFinishes) return null;
    // Band lengths and unlabelled SKUs may share a single known finish.
    const colors = product.brochureVariants!.flatMap(v => v.color ? [v.color] : []);
    const color = colors[0];
    return color && colors.every(c => c.name === color.name)
      ? { color, caption: product.name } : null;
  }
  const name = product.name.trim();
  const base = name.replace(/\s*\(demo\)$/i, "").trim().replace(/[(\[]([^()[\]]+)[)\]]$/, " $1").trim();
  if (product.excelSource.namedFinishes) {
    const { color, caption } = worksheetModel({ ...product, name: base });
    if (color && color.name !== "kafe" && caption !== base &&
        normalize(caption) !== normalize(product.brand || "") &&
        (normalize(base).replace(/-/g, " ").endsWith(color.name) || /^(?:smartwatch apple|apple watch)\b/i.test(base)))
      return { color, caption };
    const explicit = namedFinish(product.excelSource.finish || "");
    return explicit ? { color: explicit.color, caption: name } : null;
  }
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

// Keep stripping the finish from the caption even when a single swatch
// is unnecessary. Multiple choices and deliberately placed dots stay visible.
export function showProductColors(product: Product, count: number) {
  if (!count || product.hideColors === true) return false;
  if (product.brochureColorSwatches || product.hideColors === false) return true;
  if (count > 1) return true;
  if (!worksheetFinish(product)) return false;
  if (product.detailBlockPlacements?.__colors) return true;
  const text = normalize([product.brand, product.name, product.category, product.categoryPath, product.subcategory].join(" "));
  return !/\b(?:dyson|logitech|logitec|logi|chairs?|karrig(?:e|et|a|esh)?)\b/.test(text);
}
