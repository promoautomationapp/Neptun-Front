const scalar = /^[\d\s.,+−–-]+$/;
const measurement =
  /^[+−–-]?\d+(?:[.,]\d+)?\s*(?:kg|l|w|hz|gb|tb|btu|°\s*c|h)$/i;

export const isScalarDetail = (value: string) =>
  /\d/.test(value) && scalar.test(value.trim());

export type DetailTypographyKind = "number" | "metric" | "copy-long" | "copy";

interface DetailTypographyOptions {
  label?: string;
  imported?: boolean;
}

export interface DetailTypography {
  label?: string;
  separator?: string;
  value: string;
  kind: DetailTypographyKind;
}

// Keep headings on counts whose meaning cannot be inferred from their units.
export function detailTypography(text: unknown, { label, imported = false }: DetailTypographyOptions = {}): DetailTypography {
  const source = String(text);
  const colonPair = imported && source.match(/^([^:\r\n]+):[\t \r\n]*([\s\S]+)$/);
  const colonValue = colonPair && /\p{L}/u.test(colonPair[1]!) && !/^\s*https?\s*$/i.test(colonPair[1]!)
    ? colonPair[2]!.trim() : "";
  if (colonPair && colonValue) {
    if (isScalarDetail(colonValue))
      return { label: colonPair[1]!.trim(), separator: "\n", value: colonValue, kind: "number" };
    const kind = measurement.test(colonValue) ? "metric"
      : colonValue.length > 24 || colonValue.split(/\s+/).length > 4 ? "copy-long" : "copy";
    return { value: colonValue, kind };
  }
  if (imported) {
    const pair = source.match(/^([^:\r\n]+(?=\r?\n))([\t \r\n]+)([\s\S]+)$/);
    if (pair && isScalarDetail(pair[3]!)) {
      return { label: pair[1], separator: pair[2], value: pair[3]!, kind: "number" };
    }
  }
  if (label && /\p{L}/u.test(label) && isScalarDetail(source)) {
    const normalizedLabel = String(label).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const displayLabel = !imported && /program/.test(normalizedLabel) ? "PROGRAME" : label.trim().replace(/:$/, "");
    return { label: displayLabel, separator: "\n", value: source, kind: "number" };
  }
  const content = source.trim();
  const kind = isScalarDetail(content) || measurement.test(content) ? "metric"
    : content.length > 24 || content.split(/\s+/).length > 4 ? "copy-long" : "copy";
  return { value: source, kind };
}
