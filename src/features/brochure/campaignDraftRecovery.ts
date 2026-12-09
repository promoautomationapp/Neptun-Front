import { campaignSchema } from "../../domain/schemas";
import type { Campaign } from "../../domain/models";
import { withBrochureEditingAccess } from "./brochureEditingAccess";
import {
  setCampaignSaveStatus,
  clearCampaignSaveStatuses,
} from "./campaignSaveStatus";

export interface CampaignDraft {
  latest: Campaign;
  attempted?: Campaign;
  attemptedLocalUpdatedAt?: string;
  message?: string;
  retryAt?: number;
  serverRetryAt?: number;
  conflict?: boolean;
}
interface Owner {
  id: string;
  organizationId: string;
}
const prefix = "neptun-campaign-draft:v1:";
let ownerKey: string | null = null;
let hydration = Promise.resolve();
const drafts = new Map<string, CampaignDraft>();
const ownerListeners = new Set<() => void>();

let database: Promise<IDBDatabase | null> | undefined;
function draftDatabase() {
  return (database ??= new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const opening = indexedDB.open("neptun-campaign-drafts", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("drafts");
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = opening.onblocked = () => resolve(null);
  }));
}

function draftRange(owner: string) {
  return IDBKeyRange.bound(prefix + owner, prefix + owner + "\uffff");
}

async function writeDraft(
  operation: (store: IDBObjectStore) => void,
): Promise<boolean> {
  try {
    const db = await draftDatabase();
    if (!db) return false;
    return await new Promise<boolean>((resolve) => {
      const transaction = db.transaction("drafts", "readwrite");
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = transaction.onabort = () => resolve(false);
      operation(transaction.objectStore("drafts"));
    });
  } catch {
    return false;
  }
}

// Older editor tabs allowed moving the frame outside the page. Repair the
// local copy before validation so the rest of the pending edits can sync.
function readDraftCampaign(copy: Campaign) {
  for (const layers of Object.values(copy.pageArtworks ?? {})) {
    if (!Array.isArray(layers)) continue;
    for (const layer of layers) {
      if (layer?.layoutRole !== "banner") continue;
      for (const key of ["x", "y", "width", "height"] as const) {
        const value = layer[key];
        const size = key === "width" || key === "height";
        if (typeof value === "number" && Math.abs(value) <= 500 && (!size || value > 0))
          layer[key] = Math.min(100, Math.max(size ? 1 : 0, value));
      }
    }
  }
  return campaignSchema.parse(copy);
}

function restoreDraft(value: CampaignDraft) {
  // IndexedDB can contain undefined properties that the JSON API omits.
  value = JSON.parse(JSON.stringify(value)) as CampaignDraft;
  const latest = readDraftCampaign(value.latest);
  const attempted = value.attempted
    ? readDraftCampaign(value.attempted)
    : undefined;
  if (attempted && attempted.id !== latest.id) return;
  const previous = drafts.get(latest.id);
  if (previous && (previous.latest.updatedAt || "") >= (latest.updatedAt || ""))
    return;
  const draft = { ...value, latest, attempted };
  drafts.set(latest.id, draft);
  setCampaignSaveStatus(latest.id, {
    state: draft.conflict
      ? "conflict"
      : draft.message && navigator.onLine !== false
        ? "error"
        : "offline",
    message: draft.message,
    retryAt: draft.retryAt,
  });
}

function storedDraft(storage: Storage, key: string): CampaignDraft | undefined {
  try {
    return JSON.parse(storage.getItem(key) || "null") || undefined;
  } catch {
    return undefined;
  }
}

function isNewer(
  draft: CampaignDraft | undefined,
  updatedAt: string | undefined,
) {
  return (draft?.latest?.updatedAt || "") > (updatedAt || "");
}

function restoreFallbacks(storage: Storage, owner: string) {
  for (const key of Object.keys(storage)) {
    if (!key.startsWith(prefix + owner)) continue;
    try {
      const draft = storedDraft(storage, key);
      if (draft && key === prefix + owner + draft.latest?.id)
        restoreDraft(draft);
    } catch {
      // Keep loading the other drafts if a cached record is invalid.
    }
  }
}

export const campaignSaveOwner = () => ownerKey;
export const campaignDraftsReady = () => hydration;
export const pendingCampaignDrafts = () => [...drafts.values()];
export const disabledCampaignDraftMessage =
  "This brochure was disabled. Your unsaved draft is kept for recovery.";
export function subscribeCampaignSaveOwner(listener: () => void) {
  ownerListeners.add(listener);
  return () => {
    ownerListeners.delete(listener);
  };
}
export function setCampaignSaveOwner(owner: Owner | null, discard = false) {
  const next = owner ? `${owner.organizationId}:${owner.id}:` : null;
  if (discard && ownerKey) {
    const previous = ownerKey;
    void writeDraft((store) => store.delete(draftRange(previous)));
    try {
      for (const storage of [localStorage, sessionStorage])
        for (const key of Object.keys(storage))
          if (key.startsWith(prefix + previous)) storage.removeItem(key);
    } catch {
      /* The durable draft store is independent of session storage. */
    }
  }
  if (next === ownerKey && !discard) return;
  ownerKey = next;
  hydration = Promise.resolve();
  drafts.clear();
  clearCampaignSaveStatuses();
  for (const listener of ownerListeners) listener();
  if (!next) return;

  try {
    restoreFallbacks(localStorage, next);
    restoreFallbacks(sessionStorage, next);
  } catch {
    /* IndexedDB can still restore drafts when session storage is unavailable. */
  }
  const restore = async () => {
    const db = await draftDatabase();
    if (!db) return;
    const saved = await new Promise<CampaignDraft[]>((resolve, reject) => {
      const request = db
        .transaction("drafts")
        .objectStore("drafts")
        .getAll(draftRange(next));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (ownerKey !== next || hydration !== reading) return;
    for (const value of saved) {
      try {
        restoreDraft(value);
      } catch {
        /* A single damaged draft cannot prevent recovery of the others. */
      }
    }
  };
  const reading = restore().catch(() => {});
  hydration = reading;
}
export const campaignDraft = (id: string) => drafts.get(id);
export async function rememberCampaignDraft(draft: CampaignDraft) {
  const updatedAt = draft.latest.updatedAt;
  if (isNewer(drafts.get(draft.latest.id), updatedAt)) return true;
  drafts.set(draft.latest.id, draft);
  if (!ownerKey) return false;
  const key = prefix + ownerKey + draft.latest.id;
  let fallback = false;
  // Save small edits synchronously in case the tab closes before IndexedDB commits.
  try {
    if (!isNewer(storedDraft(localStorage, key), updatedAt))
      localStorage.setItem(key, JSON.stringify(draft));
    fallback = true;
  } catch {
    // IndexedDB can hold larger drafts, including offline photos.
  }
  const stored = await writeDraft((store) => {
    const request = store.get(key);
    request.onsuccess = () => {
      if (!isNewer(request.result as CampaignDraft | undefined, updatedAt))
        store.put(draft, key);
    };
  });
  try {
    if (stored) {
      if (!isNewer(storedDraft(sessionStorage, key), updatedAt))
        sessionStorage.removeItem(key);
      if (
        drafts.get(draft.latest.id) === draft &&
        !isNewer(storedDraft(localStorage, key), updatedAt)
      )
        localStorage.removeItem(key);
    } else if (
      drafts.get(draft.latest.id) === draft &&
      key === prefix + ownerKey + draft.latest.id
    ) {
      sessionStorage.setItem(key, JSON.stringify(draft));
      fallback = true;
    }
  } catch {
    // The other storage layer may still have succeeded.
  }
  return stored || fallback;
}
export function forgetCampaignDraft(id: string, updatedAt?: string) {
  if (updatedAt && isNewer(drafts.get(id), updatedAt)) return;
  drafts.delete(id);
  if (!ownerKey) return;
  const key = prefix + ownerKey + id;
  void writeDraft((store) => {
    const request = store.get(key);
    request.onsuccess = () => {
      if (
        !updatedAt ||
        !isNewer(request.result as CampaignDraft | undefined, updatedAt)
      )
        store.delete(key);
    };
  });
  try {
    for (const storage of [localStorage, sessionStorage])
      if (!updatedAt || !isNewer(storedDraft(storage, key), updatedAt))
        storage.removeItem(key);
  } catch {
    /* Optional fallback store. */
  }
}
export function recoverCampaignDrafts(remote: Campaign[]): Campaign[] {
  const ids = new Set(remote.map((item) => item.id));
  const merged = remote.map((saved) => {
    const draft = drafts.get(saved.id);
    if (!draft) return saved;
    if (saved.disabledAt) {
      draft.conflict = true;
      draft.message = disabledCampaignDraftMessage;
      rememberCampaignDraft(draft);
      setCampaignSaveStatus(saved.id, {
        state: "conflict",
        message: draft.message,
      });
      return saved;
    }
    return withBrochureEditingAccess({
      ...draft.latest,
      status: saved.status,
      reviewComments: saved.reviewComments,
      reviewHistory: saved.reviewHistory,
    }, saved);
  });
  for (const draft of drafts.values())
    if (!ids.has(draft.latest.id)) merged.push(draft.latest);
  return merged;
}
if (typeof window !== "undefined")
  window.addEventListener("neptun:session-expired", () =>
    setCampaignSaveOwner(null),
  );
