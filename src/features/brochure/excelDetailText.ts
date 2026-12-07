import type { Product } from "../../domain/models";
import { groupImportedPhoneDetails } from "./mobileDetails";

export const WORKSHEET_DETAIL_LIMIT = 4;

const heading = (value: unknown) => String(value ?? "")
  .normalize("NFD")
  .replace(/\p{M}/gu, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, " ")
  .trim();

export function excelDetailsColumn(headers: readonly unknown[], allowed = (_index: number) => true) {
  const candidates = headers.map(heading);
  const specification = /technical specification|specifications?|specifika|detaj|\bdetails?\b/;
  const leaflet = candidates.findIndex((value, index) =>
    allowed(index) && specification.test(value) && /leaflet|brochure|broshur/.test(value),
  );
  return leaflet >= 0 ? leaflet : candidates.findIndex((value, index) => allowed(index) && specification.test(value));
}

export function excelDetailCell(product: Pick<Partial<Product>, "excelSource">) {
  const cells = product.excelSource?.cells;
  if (!cells) return "";
  const headers = Object.keys(cells);
  const name = product.excelSource?.detailsHeader || headers[excelDetailsColumn(headers)];
  const dedicated = (name && cells[name]) || "";
  if (dedicated.trim()) return dedicated;
  const misplaced = Object.values(cells).filter((value) => {
    if (!/[*•]/.test(value)) return false;
    return splitExcelDetails(value).filter((row) => /^\p{L}[^:\r\n]{1,60}:\s*\S/u.test(row)).length >= 2;
  });
  return misplaced.length === 1 ? misplaced[0]! : "";
}

function detailLines(text: string, legacy = false) {
  const bullet = legacy ? /^\s*(?:[•*\-–]+|\d+[.)])\s*/ : /^\s*(?:[*•]+\s*|[-–]\s+|\d+[.)][\t ]+)/;
  return text.replace(/<\s*br\s*\/?\s*>/gi, "\n").split(/\r\n?|\n/)
    .map((line) => line.replace(bullet, "").trim())
    .filter(Boolean);
}

export function splitExcelDetails(value: unknown, worksheet = false): string[] {
  const raw = String(value ?? "");
  // A numeric bullet may directly follow its star. Keep dimensions like 20*30 intact.
  const source = worksheet ? raw.replace(/(^|\s)[*•](?=\d)/g, "$1\n") : raw;
  const rows = detailLines(source.replace(/[^\S\r\n]*[*•]+[\t ]*(?=\p{L}|[\t ]+\d)/gu, "\n"));
  if (rows.length > 1 || /^\s*[*•]/.test(raw)) return rows;
  return rows
    .flatMap((line) => {
      const parts: string[] = [];
      let depth = 0;
      let start = 0;
      for (let index = 0; index < line.length; index++) {
        const char = line[index];
        if (char === "(" || char === "[") depth++;
        if (char === ")" || char === "]") depth = Math.max(0, depth - 1);
        if (char !== "," || depth || (/\d/.test(line[index - 1] || "") && /\d/.test(line[index + 1] || ""))) continue;
        parts.push(line.slice(start, index).trim());
        start = index + 1;
      }
      parts.push(line.slice(start).trim());
      return parts.filter(Boolean);
    });
}

/** Match the original importer only when recognizing untouched saved rows. */
export function legacyExcelDetailLines(source: string) {
  return detailLines(!/[\r\n]/.test(source) && source.split(",").length >= 4
    ? source.replace(/,\s*/g, "\n") : source, true);
}

export function automaticExcelDetailLines(product: Omit<Partial<Product>, "brochureDetails"> & { brochureDetails?: readonly unknown[] }) {
  if (product.excelSource?.preserveWorksheet) return undefined;
  const source = excelDetailCell(product);
  if (!source || product.autoSpecsDisabled || product.brochureDetailOrderManual) return undefined;
  const { brochureDetails: saved, ...identity } = product;
  const details = splitExcelDetails(source);
  if (saved === undefined) return details;
  if (saved.length && saved.every((row) => typeof row === "string" && /^(?:zbritja?\s*(?:euro)?\s*:\s*)?[\d\s.,]+\s*€$/iu.test(row))) return details;
  const original = legacyExcelDetailLines(source);
  const matches = (rows: string[]) => saved.length === rows.length && saved.every((row, index) => row === rows[index]);
  return matches(original) || matches(groupImportedPhoneDetails(identity, original)) ? details : undefined;
}
