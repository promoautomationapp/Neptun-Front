export interface BrochurePosition {
  page: number;
  order: number;
  label: string;
  banner?: true;
}

export function parseBrochurePosition(value: unknown): BrochurePosition | null {
  if (value === null || value === undefined || String(value).trim() === "")
    return null;
  const raw = String(value).trim().replace(",", ".");
  const banner = /^(\d+)\.x+$/i.exec(raw);
  if (banner) {
    const page = Number(banner[1]);
    return page >= 1 && page <= 999
      ? { page, order: 0, label: `${page}.xxxx`, banner: true }
      : null;
  }
  // Excel can serialize 1.1 as 1.1000000000000001. Preserve its displayed slot.
  const clean = /^\d+\.\d{8,}$/.test(raw)
    ? String(Number(Number(raw).toFixed(4)))
    : raw;
  if (/^\d+$/.test(clean)) {
    const page = Number(clean);
    return page >= 1 && page <= 999
      ? { page, order: 0, label: `${page}.0` }
      : null;
  }
  const match = clean.match(/^(\d+)\.(\d+)$/);
  if (!match) return null;
  const page = Number(match[1]);
  const order = Number(match[2]);
  return page >= 1 && page <= 999 && order >= 0 && order <= 999
    ? { page, order, label: `${page}.${order}` }
    : null;
}
