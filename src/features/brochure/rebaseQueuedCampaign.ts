import type { Campaign } from "../../domain/models";
import { withBrochureEditingAccess } from "./brochureEditingAccess";

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, index) => equal(item, b[index]));
  if (!isObject(a) || !isObject(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(
    (key) => equal(a[key], b[key]),
  );
}

function indexItems(items: unknown[], field: string) {
  const identity = ["products", "bundleProducts", "brochureVariants"].includes(field)
    ? "code"
    : field === "brochureDetails" ? "key" : "id";
  const index = new Map<string, Fields>();
  const counts = new Map<string, number>();
  for (const item of items) {
    if (!isObject(item)) return;
    const id = item[identity];
    if ((typeof id !== "string" && typeof id !== "number") || id === "") return;
    const key = String(id);
    const occurrence = (counts.get(key) ?? 0) + 1;
    if (occurrence > 1 && identity !== "code") return;
    counts.set(key, occurrence);
    index.set(JSON.stringify([key, occurrence]), item);
  }
  return index;
}

function rebaseList(base: unknown[], saved: unknown[], queued: unknown[], field: string) {
  const before = indexItems(base, field);
  const current = indexItems(saved, field);
  const after = indexItems(queued, field);
  if (!before || !current || !after)
    return field === "brochureDetails" && base.length === saved.length && base.length === queued.length
      ? queued.map((item, index) => rebase(base[index], saved[index], item, ""))
      : queued;

  const values = new Map<string, unknown>();
  for (const key of new Set([...current.keys(), ...after.keys()])) {
    if (before.has(key) && (!current.has(key) || !after.has(key))) continue;
    values.set(key, rebase(before.get(key), current.get(key), after.get(key), ""));
  }
  const localOrder = [...after.keys()];
  const savedOrder = [...current.keys()];
  const reordered = !equal(
    localOrder.filter((key) => before.has(key)),
    [...before.keys()].filter((key) => after.has(key)),
  );
  const order = (reordered ? localOrder : savedOrder).filter((key) => values.has(key));
  const otherOrder = reordered ? savedOrder : localOrder;
  for (const [index, key] of otherOrder.entries()) {
    if (order.includes(key) || !values.has(key)) continue;
    const next = otherOrder.slice(index + 1).find((item) => order.includes(item));
    const previous = next === undefined
      ? otherOrder.slice(0, index).reverse().find((item) => order.includes(item))
      : undefined;
    const insertAt = next !== undefined ? order.indexOf(next) :
      previous !== undefined ? order.indexOf(previous) + 1 : order.length;
    order.splice(insertAt, 0, key);
  }
  return order.map((key) => values.get(key));
}

function rebase(base: unknown, saved: unknown, queued: unknown, field: string): unknown {
  if (equal(base, queued)) return saved;
  if (equal(base, saved) || equal(saved, queued)) return queued;
  if (isObject(saved) && isObject(queued) && (isObject(base) || base === undefined)) {
    const fields = new Set([...Object.keys(base ?? {}), ...Object.keys(saved), ...Object.keys(queued)]);
    return Object.fromEntries(
      [...fields].flatMap((key) => {
        const value = rebase(base?.[key], saved[key], queued[key], key);
        return value === undefined ? [] : [[key, value]];
      }),
    );
  }
  if (Array.isArray(saved) && Array.isArray(queued) && (Array.isArray(base) || base === undefined))
    return rebaseList(base ?? [], saved, queued, field);
  return queued;
}

/** Apply only the edits made while the prior request was in flight. */
export function rebaseQueuedCampaign(source: Campaign, saved: Campaign, queued: Campaign): Campaign {
  const merged = rebase(source, saved, queued, "") as Campaign;
  return withBrochureEditingAccess({
    ...merged,
    version: saved.version,
    updatedAt: queued.updatedAt,
    updatedBy: saved.updatedBy,
    status: saved.status,
    reviewComments: saved.reviewComments,
    reviewHistory: saved.reviewHistory,
  }, saved);
}
