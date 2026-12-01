export const CAMPAIGN_DATE_LAYER = "campaign-date-layer";

export function formatDates(
  start?: string,
  end?: string,
  includeYear = true,
  compactSameMonth = false,
) {
  if (!start && !end) return "Datat e fushatës";
  const months = [
    "janar",
    "shkurt",
    "mars",
    "prill",
    "maj",
    "qershor",
    "korrik",
    "gusht",
    "shtator",
    "tetor",
    "nëntor",
    "dhjetor",
  ];
  const fmt = (date?: string) => {
    if (!date) return "—";
    const [year, month, day] = date.split("-").map(Number);
    return `${day} ${months[(month ?? 0) - 1] || ""}${includeYear ? ` ${year}` : ""}`;
  };
  if (
    compactSameMonth &&
    start &&
    end &&
    start !== end &&
    start.slice(0, 7) === end.slice(0, 7)
  ) {
    return `${Number(start.slice(8, 10))} – ${fmt(end)}`;
  }
  return start === end ? fmt(start) : `${fmt(start)} – ${fmt(end)}`;
}
