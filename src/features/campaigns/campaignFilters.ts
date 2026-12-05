import { campaignValidity } from "./campaignValidity";
import type { Campaign, Product } from "../../domain/models";
import { normalize } from "../brochure/utils";
import { resolveBrochureFormat } from "../brochure/brochureFormat";
export interface CampaignFilters {
  query: string;
  visibility: string;
  status: string;
  period: string;
  type: string;
  format: string;
  from: string;
  to: string;
  createdFrom: string;
  createdTo: string;
  modifiedFrom: string;
  modifiedTo: string;
  sort: string;
}
export const emptyCampaignFilters: CampaignFilters = {
  query: "",
  visibility: "active",
  status: "all",
  period: "all",
  type: "all",
  format: "all",
  from: "",
  to: "",
  createdFrom: "",
  createdTo: "",
  modifiedFrom: "",
  modifiedTo: "",
  sort: "updated_desc",
};
const statuses = [
  "all",
  "in_progress",
  "in_review",
  "changes_requested",
  "completed",
  "expired",
];
const periods = ["all", "past", "current", "upcoming", "one_day"];
const sorts = [
  "updated_desc",
  "updated_asc",
  "created_desc",
  "created_asc",
  "start_desc",
  "start_asc",
  "name",
];
function date(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return "";
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
    ? value
    : "";
}

function dateRange(first: unknown, last: unknown) {
  const from = date(first);
  const to = date(last);
  return from && to && from > to
    ? ([to, from] as const)
    : ([from, to] as const);
}

export function campaignTimestamp(value?: string) {
  if (!value) return null;
  const time = new Date(value);
  return Number.isFinite(time.getTime()) ? time : null;
}
/** Browser preferences are untrusted and may come from an older build. */
export function normalizeCampaignFilters(value: unknown): CampaignFilters {
  const input =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const choice = (key: string, allowed: string[], fallback: string) =>
    typeof input[key] === "string" && allowed.includes(input[key])
      ? input[key]
      : fallback;
  const text = (key: string, fallback: string, max: number) =>
    typeof input[key] === "string" ? input[key].slice(0, max) : fallback;
  const [from, to] = dateRange(input.from, input.to);
  const [createdFrom, createdTo] = dateRange(
    input.createdFrom,
    input.createdTo,
  );
  const [modifiedFrom, modifiedTo] = dateRange(
    input.modifiedFrom,
    input.modifiedTo,
  );
  return {
    query: text("query", "", 500),
    visibility: choice("visibility", ["active", "disabled", "all"], "active"),
    status: choice("status", statuses, "all"),
    period: choice("period", periods, "all"),
    type: text("type", "all", 200),
    format: text("format", "all", 200),
    from,
    to,
    createdFrom,
    createdTo,
    modifiedFrom,
    modifiedTo,
    sort: choice("sort", sorts, "updated_desc"),
  };
}
export const campaignTimeZone = "Europe/Belgrade";
const campaignDayFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: campaignTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function campaignToday(now = new Date()) {
  const parts = campaignDayFormatter.formatToParts(now);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

function matchesTimestampRange(
  timestamp: Date | null,
  from: string,
  to: string,
) {
  if (!from && !to) return true;
  if (!timestamp) return false;
  const day = campaignToday(timestamp);
  return (!from || day >= from) && (!to || day <= to);
}

function compareTimestamps(
  first: Date | null,
  second: Date | null,
  ascending: boolean,
) {
  if (!first || !second) return first ? -1 : second ? 1 : 0;
  return ascending
    ? first.getTime() - second.getTime()
    : second.getTime() - first.getTime();
}
function searchProduct(product: Product): unknown[] {
  return [
    product.code,
    product.name,
    product.brand,
    (product as Product & { model?: string }).model,
    product.category,
    product.subcategory,
    ...(product.bundleProducts || []).flatMap(searchProduct),
  ];
}
function interval(item: Campaign) {
  const first = date(item.startDate),
    last = date(item.endDate);
  const start = first || last,
    end = last || first;
  return start > end ? { start: end, end: start } : { start, end };
}
export function filterCampaigns(
  campaigns: Campaign[],
  input: CampaignFilters,
  now = new Date(),
) {
  const filters = normalizeCampaignFilters(input),
    today = campaignToday(now);
  const terms = normalize(filters.query).split(/\s+/).filter(Boolean);
  return campaigns
    .filter((item) => {
      if (filters.visibility === "active" && item.disabledAt) return false;
      if (filters.visibility === "disabled" && !item.disabledAt) return false;
      const searchable = normalize(
        [
          item.name,
          item.type,
          item.startDate,
          item.endDate,
          ...(item.products || []).flatMap(searchProduct),
        ].join(" "),
      );
      if (!terms.every((term) => searchable.includes(term))) return false;
      if (
        filters.status !== "all" &&
        (filters.status === "expired"
          ? campaignValidity(item, now) !== "expired"
          : (item.status || "in_progress") !== filters.status)
      )
        return false;
      if (filters.type !== "all" && item.type !== filters.type) return false;
      if (
        filters.format !== "all" &&
        resolveBrochureFormat(item).id !== filters.format
      )
        return false;
      const { start, end } = interval(item);
      // Undated drafts are neither past, current, upcoming nor one-day campaigns.
      if (
        (filters.from || filters.to || filters.period !== "all") &&
        (!start || !end)
      )
        return false;
      if (filters.from && end < filters.from) return false;
      if (filters.to && start > filters.to) return false;
      if (filters.period === "one_day" && start !== end) return false;
      if (filters.period === "past" && end >= today) return false;
      if (filters.period === "current" && !(start <= today && end >= today))
        return false;
      if (filters.period === "upcoming" && start <= today) return false;
      if (
        !matchesTimestampRange(
          campaignTimestamp(item.createdAt),
          filters.createdFrom,
          filters.createdTo,
        )
      )
        return false;
      if (
        !matchesTimestampRange(
          campaignTimestamp(item.updatedAt),
          filters.modifiedFrom,
          filters.modifiedTo,
        )
      )
        return false;
      return true;
    })
    .sort((a, b) => {
      if (filters.sort === "name") return a.name.localeCompare(b.name);
      if (filters.sort === "start_asc" || filters.sort === "start_desc") {
        const first = interval(a).start,
          last = interval(b).start;
        if (!first || !last) return first ? -1 : last ? 1 : 0;
        return filters.sort === "start_asc"
          ? first.localeCompare(last)
          : last.localeCompare(first);
      }
      if (filters.sort.startsWith("created_")) {
        return compareTimestamps(
          campaignTimestamp(a.createdAt),
          campaignTimestamp(b.createdAt),
          filters.sort === "created_asc",
        );
      }
      const modified = (item: Campaign) =>
        (
          campaignTimestamp(item.updatedAt) ?? campaignTimestamp(item.createdAt)
        )?.getTime() ?? 0;
      return filters.sort === "updated_asc"
        ? modified(a) - modified(b)
        : modified(b) - modified(a);
    });
}
