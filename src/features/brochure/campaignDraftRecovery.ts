import { campaignSchema } from "../../domain/schemas";
import type { Campaign } from "../../domain/models";
import {
  setCampaignSaveStatus,
  clearCampaignSaveStatuses,
} from "./campaignSaveStatus";

export interface CampaignDraft {
  latest: Campaign;
  attempted?: Campaign;
  message?: string;
  retryAt?: number;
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
  return database ??= new Promise((resolve) => {
    if (typeof indexedDB === "undefined") {
      resolve(null);
      return;
    }
    const opening = indexedDB.open("neptun-campaign-drafts", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("drafts");
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = opening.onblocked = () => resolve(null);
  });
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

function restoreDraft(value: CampaignDraft) {
  const latest = campaignSchema.parse(value.latest);
  const attempted = value.attempted
    ? campaignSchema.parse(value.attempted)
    : undefined;
  if (attempted && attempted.id !== latest.id) return;
  const previous = drafts.get(latest.id);
  if (previous && (previous.latest.updatedAt || "") >= (latest.updatedAt || ""))
    return;
  const draft = { ...value, latest, attempted };
  drafts.set(latest.id, draft);
  setCampaignSaveStatus(latest.id, {
    state: draft.conflict ? "conflict" : "offline",
    message: draft.message,
    retryAt: draft.retryAt,
  });
}

export const campaignSaveOwner = () => ownerKey;
export const campaignDraftsReady = () => hydration;
export const pendingCampaignDrafts = () => [...drafts.values()];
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
      for (const key of Object.keys(sessionStorage))
        if (key.startsWith(prefix + previous)) sessionStorage.removeItem(key);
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
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(prefix + next)) continue;
      try {
        const draft = JSON.parse(sessionStorage.getItem(key) || "null");
        if (key === prefix + next + draft?.latest?.id) restoreDraft(draft);
      } catch {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    /* IndexedDB can still restore drafts when session storage is unavailable. */
  }
  const restore = async () => {
    const db = await draftDatabase();
    if (!db) return;
    const saved = await new Promise<CampaignDraft[]>((resolve, reject) => {
      const request = db.transaction("drafts").objectStore("drafts").getAll(draftRange(next));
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
  drafts.set(draft.latest.id, draft);
  if (!ownerKey) return false;
  const key = prefix + ownerKey + draft.latest.id;
  const stored = await writeDraft((store) => store.put(draft, key));
  try {
    if (stored) sessionStorage.removeItem(key);
    else if (drafts.get(draft.latest.id) === draft && key === prefix + ownerKey + draft.latest.id)
      sessionStorage.setItem(key, JSON.stringify(draft));
    return stored || sessionStorage.getItem(key) !== null;
  } catch {
    return stored;
  }
}
export function forgetCampaignDraft(id: string) {
  drafts.delete(id);
  if (!ownerKey) return;
  const key = prefix + ownerKey + id;
  void writeDraft((store) => store.delete(key));
  try {
    sessionStorage.removeItem(key);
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
      draft.message =
        "This brochure was disabled. Your unsaved draft is kept for recovery.";
      rememberCampaignDraft(draft);
      setCampaignSaveStatus(saved.id, {
        state: "conflict",
        message: draft.message,
      });
      return saved;
    }
    return {
      ...draft.latest,
      status: saved.status,
      reviewComments: saved.reviewComments,
      reviewHistory: saved.reviewHistory,
    };
  });
  for (const draft of drafts.values())
    if (!ids.has(draft.latest.id)) merged.push(draft.latest);
  return merged;
}
if (typeof window !== "undefined")
  window.addEventListener("neptun:session-expired", () =>
    setCampaignSaveOwner(null),
  );
