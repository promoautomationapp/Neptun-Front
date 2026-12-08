import { loadSettings, persistSettings } from "../settings/settings.api";
import { resolveSettings } from "../settings/settings.schema";
import { z } from "zod";
import { request, ApiError, normalizeApiDocument } from "../../api/client";
import { campaignSaveStatus, subscribeCampaignSaveStatus, setCampaignSaveStatus } from "./campaignSaveStatus";
import { campaignEditSignature } from "./campaignEditHistory";
import { rebaseQueuedCampaign } from "./rebaseQueuedCampaign";
import {
  campaignDraft,
  campaignDraftsReady,
  disabledCampaignDraftMessage,
  pendingCampaignDrafts,
  campaignSaveOwner,
  forgetCampaignDraft,
  recoverCampaignDrafts,
  rememberCampaignDraft,
  subscribeCampaignSaveOwner,
  type CampaignDraft,
} from "./campaignDraftRecovery";
import { brochureEditingAccessSchema, campaignSchema } from "../../domain/schemas";
import type { Campaign, JsonValue, Settings } from "../../domain/models";
import { confirmBrochureConnection, brochureIsOffline as isOffline, resolvedDraftImages, uploadDraftImages } from "./brochureDraftImages";

export { getSession, login, logout } from "../auth/auth.api";
export const getMembers = async () =>
  (
    await request(
      "/api/team/members",
      z.object({
        members: z.array(
          z.object({
            id: z.string().optional(),
            name: z.string().optional(),
            username: z
              .string()
              .nullable()
              .transform((value) => value ?? undefined)
              .optional(),
            email: z.string(),
            role: z.enum(["pm", "staff", "admin", "superadmin"]),
          }),
        ),
      }),
    )
  ).members;
const fetchCampaign = async (id: string, signal?: AbortSignal) =>
  (
    await request(
      `/api/team/campaigns/${encodeURIComponent(id)}`,
      z.object({ campaign: campaignSchema }),
      { signal },
    )
  ).campaign;
export const getCampaigns = async (signal?: AbortSignal) => {
  await campaignDraftsReady();
  const remote = await request(
    "/api/team/campaigns?includeDisabled=true",
    z.object({ campaigns: z.array(campaignSchema) }),
    { signal, timeoutMs: isOffline() ? 6000 : undefined },
  ).catch((error: unknown) => {
    if (!signal?.aborted && transientSaveError(error) && pendingCampaignDrafts().length && isOffline())
      return null;
    throw error;
  });
  if (!remote) return recoverCampaignDrafts([]);
  confirmBrochureConnection();
  const campaigns = recoverCampaignDrafts(remote.campaigns);
  syncCampaignDrafts();
  return campaigns;
};
export const getCampaign = async (id: string, signal?: AbortSignal) => {
  await campaignDraftsReady();
  return recoverCampaignDrafts([await fetchCampaign(id, signal)]).find(
    (item) => item.id === id,
  )!;
};
export type BrochureAccessAction =
  | { action: "lock" | "unlock" }
  | { action: "pm-access"; enabled: boolean };
const editingAccessUrl = (id: string) => `/api/team/campaigns/${encodeURIComponent(id)}/editing-access`;
export const getBrochureEditingAccess = (id: string, signal?: AbortSignal) =>
  request(editingAccessUrl(id), brochureEditingAccessSchema.extend({ version: z.number().int() }), { signal });
export async function changeBrochureEditingAccess(id: string, action: BrochureAccessAction) {
  const { campaign } = await request(editingAccessUrl(id), z.object({ campaign: campaignSchema }), {
    method: "POST",
    body: action,
  });
  if (campaign.version) acknowledgedVersions.set(id, campaign.version);
  return campaign;
}
interface PendingSave {
  latest: Campaign | null;
  accepted?: { source: Campaign; response: Campaign };
  promise: Promise<Campaign>;
  controller: AbortController;
  wake?: () => void;
  checkingConnection?: boolean;
}
const pendingSaves = new Map<string, PendingSave>();
const acknowledgedVersions = new Map<string, number>();
const uploadedDraftImages = new Map<string, string>();
const campaignSavedListeners = new Set<(saved: Campaign, localUpdatedAt?: string) => void>();
const checkedConflicts = new Map<string, string>();
let draftSyncTimer: ReturnType<typeof setTimeout> | undefined;
const draftRevision = (draft: CampaignDraft) =>
  `${draft.latest.version || 0}:${draft.latest.updatedAt || ""}`;
subscribeCampaignSaveOwner(() => {
  for (const pending of pendingSaves.values()) pending.controller.abort();
  pendingSaves.clear();
  acknowledgedVersions.clear();
  uploadedDraftImages.clear();
  checkedConflicts.clear();
  clearTimeout(draftSyncTimer);
  const owner = campaignSaveOwner();
  if (owner) {
    // The owner notification runs before IndexedDB hydration starts.
    queueMicrotask(() => {
      void campaignDraftsReady().then(() => {
        if (owner === campaignSaveOwner()) syncCampaignDrafts();
      });
    });
  }
});
export function hasAcknowledgedCampaign(id: string): boolean {
  return acknowledgedVersions.has(id);
}
export function acknowledgedCampaignVersion(id: string) {
  return acknowledgedVersions.get(id);
}
export function hasPendingSaves() {
  return pendingSaves.size > 0;
}
export function subscribeCampaignSaved(listener: (saved: Campaign, localUpdatedAt?: string) => void) {
  campaignSavedListeners.add(listener);
  return () => { campaignSavedListeners.delete(listener); };
}
function queuedSnapshot(state: PendingSave) {
  const { accepted, latest } = state;
  if (!latest || !accepted || latest.version !== accepted.source.version) return latest;
  return rebaseQueuedCampaign(
    resolvedDraftImages(accepted.source, uploadedDraftImages),
    accepted.response,
    resolvedDraftImages(latest, uploadedDraftImages),
  );
}
function saveSignature(campaign: Campaign) {
  return campaignEditSignature(normalizeApiDocument(campaign));
}
function transientSaveError(error: unknown) {
  return (
    error instanceof TypeError ||
    (error instanceof ApiError &&
      ([408, 429].includes(error.status) || error.status >= 500))
  );
}
function waitForRetry(milliseconds: number, signal: AbortSignal, pending?: PendingSave) {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<void>((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      if (pending) pending.wake = undefined;
      signal.removeEventListener("abort", abort);
      resolve();
    };
    if (pending) pending.wake = finish;
    const timer = setTimeout(finish, Math.max(0, milliseconds));
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
  });
}
/** A lost response is not proof of a failed write. Never replay against a newer
 * server version unless that exact attempted edit was already acknowledged. */
async function reconcileSave(
  attempted: Campaign,
  signal: AbortSignal,
): Promise<Campaign | null> {
  let remote: Campaign;
  try {
    remote = await fetchCampaign(attempted.id, signal);
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 404 &&
      attempted.version === undefined
    )
      return null;
    throw error;
  }
  if (!remote.disabledAt && saveSignature(remote) === saveSignature(attempted))
    return remote;
  if (
    !remote.disabledAt &&
    attempted.version !== undefined &&
    remote.version === attempted.version
  )
    return null;
  throw new ApiError(
    "The previous save could not be confirmed. Use Save changes to retry.",
    409,
    "VERSION_CONFLICT",
  );
}
const connectionWaiters = new Set<() => void>();
export function resumeBrochureSaves() {
  const reconnecting = isOffline() || connectionWaiters.size > 0;
  confirmBrochureConnection();
  for (const resume of connectionWaiters) resume();
  if (reconnecting) syncCampaignDrafts(true);
}
// The queue always carries the full snapshot, including edits accumulated
// offline. An edit wakes only a local backoff, never a server Retry-After.
function requestFlush(id: string, pending: PendingSave) {
  pending.wake?.();
  if (!isOffline() || pending.checkingConnection) return;
  pending.checkingConnection = true;
  void request(editingAccessUrl(id), z.object({ version: z.number() }), {
    signal: pending.controller.signal, timeoutMs: 5000,
  }).then(() => {
    if (!pending.controller.signal.aborted) resumeBrochureSaves();
  }).catch(() => {
    // Keep the durable draft and retry on the next edit, focus or heartbeat.
  }).finally(() => { pending.checkingConnection = false; });
}
function waitUntilOnline(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      connectionWaiters.delete(resume);
      window.removeEventListener("online", resume);
      window.removeEventListener("focus", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
      signal.removeEventListener("abort", abort);
    };
    const resume = () => {
      if (isOffline()) return;
      cleanup();
      resolve();
    };
    const abort = () => {
      cleanup();
      reject(signal.reason);
    };
    connectionWaiters.add(resume);
    window.addEventListener("online", resume);
    window.addEventListener("focus", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
    else if (!isOffline()) resume();
  });
}

// An offline save keeps its network promise pending until reconnection.
// Let the editor close once the local write is confirmed in that case.
export async function confirmImageSave(id: string, saved: Promise<Campaign>) {
  let unsubscribe = () => {};
  const offline = new Promise<null>((resolve, reject) => {
    const check = () => {
      const status = campaignSaveStatus(id);
      if (status.state !== "offline") return;
      if (status.message) reject(new Error(status.message));
      else resolve(null);
    };
    unsubscribe = subscribeCampaignSaveStatus(check);
    check();
  });
  try {
    return await Promise.race([saved, offline]);
  } finally {
    unsubscribe();
  }
}

export async function saveCampaignChanges(id: string, visible?: Campaign): Promise<"saved" | "offline"> {
  await campaignDraftsReady();
  const draft = campaignDraft(id);
  if (!draft) {
    await pendingSaves.get(id)?.promise;
    if (campaignSaveStatus(id).state !== "saved") throw new Error("Could not save changes.");
    if (visible) {
      // Never resubmit an idle viewer's stale snapshot. Verify the actual page
      // artwork rather than reporting success because the write queue is empty.
      const remote = await fetchCampaign(id);
      if (campaignDraft(id)) return saveCampaignChanges(id);
      if (remote.version !== visible.version || remote.disabledAt)
        throw new Error("The shared version changed. Check the latest changes before saving.");
      const artwork = (c: Campaign) => saveSignature({ id, pageArtworks: c.pageArtworks } as Campaign);
      if (artwork(remote) !== artwork(visible))
        throw new Error("The banner differs from the shared version. Keep this tab open.");
    }
    return "saved";
  }
  if (isOffline()) {
    // Chrome on managed Windows networks may report offline for an entire
    // session. A successful authenticated read is stronger evidence.
    try {
      await request(editingAccessUrl(id), z.object({ version: z.number() }), { timeoutMs: 5000 });
      resumeBrochureSaves();
    } catch (error) {
      if (!transientSaveError(error)) throw error;
      const latest = campaignDraft(id);
      if (!latest && campaignSaveStatus(id).state === "saved") return "saved";
      if (!latest || !(await rememberCampaignDraft(latest)))
        throw new Error("This browser could not save a local copy of your edits.");
      return "offline";
    }
  }
  const pending = pendingSaves.get(id);
  if (pending) {
    requestFlush(id, pending);
    await pending.promise;
  }
  else if (campaignDraft(id)) await retryCampaignSave(id);
  if (campaignSaveStatus(id).state !== "saved") throw new Error("Could not save changes.");
  return "saved";
}

function syncCampaignDrafts(reconnected = false) {
  if (isOffline() || !campaignSaveOwner()) return;
  for (const draft of pendingCampaignDrafts()) {
    const id = draft.latest.id;
    if (pendingSaves.has(id) || draft.message === disabledCampaignDraftMessage ||
        (draft.serverRetryAt && draft.serverRetryAt > Date.now()) ||
        (!reconnected && draft.retryAt && draft.retryAt > Date.now())) continue;
    if (draft.conflict) {
      // Recheck a recovered conflict once after sign-in. The server merges
      // the draft with other edits made since its original revision.
      if (checkedConflicts.get(id) === draftRevision(draft)) continue;
      checkedConflicts.set(id, draftRevision(draft));
    }
    void retryCampaignSave(id).catch(() => {});
  }
  scheduleDraftSync();
}
function scheduleDraftSync() {
  clearTimeout(draftSyncTimer);
  if (isOffline()) return;
  const next = Math.min(...pendingCampaignDrafts()
    .filter((draft) => draft.retryAt && !draft.conflict && !pendingSaves.has(draft.latest.id))
    .map((draft) => draft.retryAt!));
  if (Number.isFinite(next))
    draftSyncTimer = setTimeout(syncCampaignDrafts, Math.max(0, next - Date.now()));
}
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", (event) => {
    if (!pendingCampaignDrafts().length && !pendingSaves.size) return;
    event.preventDefault();
    event.returnValue = true;
  });
  window.addEventListener("online", () => {
    for (const pending of pendingSaves.values()) pending.wake?.();
    syncCampaignDrafts(true);
  });
  window.addEventListener("focus", () => syncCampaignDrafts());
  window.addEventListener("pageshow", () => syncCampaignDrafts());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncCampaignDrafts();
  });
}

export function retryCampaignSave(id: string): Promise<Campaign> {
  const draft = campaignDraft(id);
  if (!draft) return Promise.reject(new Error("No unsaved changes to retry."));
  return saveCampaign(draft.latest);
}
export function saveCampaign(campaign: Campaign): Promise<Campaign> {
  const owner = campaignSaveOwner();
  if (!owner) return Promise.reject(new ApiError("Sign in to continue.", 401));
  const pending = pendingSaves.get(campaign.id);
  if (pending) {
    pending.latest = structuredClone(campaign);
    rememberCampaignDraft({
      ...campaignDraft(campaign.id),
      latest: queuedSnapshot(pending)!,
    });
    requestFlush(campaign.id, pending);
    return pending.promise;
  }
  const recovered = campaignDraft(campaign.id);
  const draft: CampaignDraft = {
    ...recovered,
    retryAt: recovered?.serverRetryAt,
    latest: structuredClone(campaign),
  };
  rememberCampaignDraft(draft);
  const state: PendingSave = {
    latest: draft.latest,
    promise: Promise.resolve(campaign),
    controller: new AbortController(),
  };
  pendingSaves.set(campaign.id, state);
  const signal = state.controller.signal;
  const active = () => owner === campaignSaveOwner() && !signal.aborted;
  const remember = () =>
    active() && rememberCampaignDraft({ ...draft, latest: queuedSnapshot(state) ?? draft.latest });
  const pauseOffline = async () => {
    if (!isOffline()) return;
    const stored = await remember();
    signal.throwIfAborted();
    setCampaignSaveStatus(campaign.id, {
      state: "offline",
      ...(!stored && { message: "This browser could not save a local copy of your edits." }),
    });
    requestFlush(campaign.id, state);
    await waitUntilOnline(signal);
    setCampaignSaveStatus(campaign.id, { state: "saving" });
  };
  setCampaignSaveStatus(campaign.id, {
    state: "saving",
    retryAt: draft.retryAt,
  });
  state.promise = (async () => {
    let saved = campaign;
    const acknowledge = (source: Campaign, response: Campaign) => {
      saved = response;
      if (response.version) acknowledgedVersions.set(response.id, response.version);
      state.accepted = { source, response };
      draft.attempted = undefined;
      draft.attemptedLocalUpdatedAt = undefined;
      if (state.latest) remember();
    };
    const matchesAttempt = (attempt: Campaign) => {
      const queued = queuedSnapshot(state);
      return queued && (
        (draft.attemptedLocalUpdatedAt &&
          queued.updatedAt === draft.attemptedLocalUpdatedAt) ||
        saveSignature(resolvedDraftImages(queued, uploadedDraftImages)) === saveSignature(attempt)
      );
    };
    await pauseOffline();
    // Send the first edit immediately. Changes made during the request
    // are coalesced and rebased onto its response below.
    if (draft.retryAt && draft.retryAt > Date.now())
      await waitForRetry(draft.retryAt - Date.now(), signal);
    if (draft.attempted && !draft.conflict) {
      const attempt = draft.attempted;
      const reconciled = await reconcileSave(attempt, signal);
      if (reconciled) {
        if (matchesAttempt(attempt)) {
          draft.latest = queuedSnapshot(state)!;
          state.latest = null;
        }
        acknowledge(attempt, reconciled);
      }
    }
    let retries = 0;
    while (state.latest) {
      await pauseOffline();
      signal.throwIfAborted();
      const source = state.latest;
      const next = queuedSnapshot(state)!;
      draft.latest = next;
      state.latest = null;
      draft.message = undefined;
      draft.retryAt = undefined;
      draft.serverRetryAt = undefined;
      let attempted: Campaign | undefined;
      try {
        attempted = await uploadDraftImages(next, uploadedDraftImages, signal);
        signal.throwIfAborted();
        draft.attempted = attempted;
        draft.attemptedLocalUpdatedAt = next.updatedAt;
        remember();
        saved = (
          await request(
            "/api/team/campaigns",
            z.object({ campaign: campaignSchema }),
            {
              method: "POST",
              body: { campaign: attempted },
              signal,
            },
          )
        ).campaign;
      } catch (error) {
        if (!active() || !transientSaveError(error) || retries >= 2)
          throw error;
        retries += 1;
        draft.message =
          error instanceof Error ? error.message : "Could not save changes.";
        draft.retryAt =
          Date.now() +
          (error instanceof ApiError
            ? (error.retryAfterSeconds ?? 2 ** retries)
            : 2 ** retries) *
            1000;
        if (error instanceof ApiError && (error.status === 429 || error.retryAfterSeconds))
          draft.serverRetryAt = draft.retryAt;
        state.latest ??= source;
        remember();
        setCampaignSaveStatus(campaign.id, {
          state: "saving",
          message: draft.message,
          retryAt: draft.retryAt,
        });
        const wasOffline = isOffline();
        await pauseOffline();
        if (draft.serverRetryAt || (!wasOffline && state.latest === source))
          await waitForRetry(draft.retryAt - Date.now(), signal, draft.serverRetryAt ? undefined : state);
        const reconciled = attempted && await reconcileSave(attempted, signal);
        if (reconciled) {
          if (matchesAttempt(attempted!)) {
            draft.latest = queuedSnapshot(state)!;
            state.latest = null;
          }
          acknowledge(source, reconciled);
        }
        // An unchanged version is safe to retry with the latest coalesced edits.
        continue;
      }
      signal.throwIfAborted();
      acknowledge(source, saved);
      if (state.latest) await waitForRetry(120, signal, state);
    }
    if (active()) {
      forgetCampaignDraft(campaign.id, draft.latest.updatedAt);
      checkedConflicts.delete(campaign.id);
      setCampaignSaveStatus(campaign.id, {
        state: "saved",
        savedAt: saved.updatedAt,
      });
      for (const listener of campaignSavedListeners) listener(saved, draft.latest.updatedAt);
    }
    return saved;
  })()
    .catch((error) => {
      if (active()) {
        const current = campaignDraft(campaign.id);
        draft.latest = queuedSnapshot(state) ?? current?.latest ?? draft.latest;
        draft.message =
          error instanceof Error ? error.message : "Could not save changes.";
        draft.retryAt = transientSaveError(error)
          ? Date.now() + Math.max(30, error instanceof ApiError ? error.retryAfterSeconds ?? 0 : 0) * 1000
          : undefined;
        if (error instanceof ApiError && (error.status === 429 || error.retryAfterSeconds))
          draft.serverRetryAt = draft.retryAt;
        draft.conflict = error instanceof ApiError &&
          ["VERSION_CONFLICT", "BROCHURE_EDIT_LOCKED", "BROCHURE_PREVIEW_ONLY"].includes(error.code || "");
        if (draft.conflict)
          checkedConflicts.set(campaign.id, draftRevision(draft));
        rememberCampaignDraft(draft);
        setCampaignSaveStatus(campaign.id, {
          state:
            error instanceof ApiError && error.code === "VERSION_CONFLICT"
              ? "conflict"
              : "error",
          message: draft.message,
          retryAt: draft.retryAt,
        });
      }
      throw error;
    })
    .finally(() => {
      if (pendingSaves.get(campaign.id) === state)
        pendingSaves.delete(campaign.id);
      if (!pendingSaves.size)
        while (uploadedDraftImages.size > 12)
          uploadedDraftImages.delete(uploadedDraftImages.keys().next().value!);
      scheduleDraftSync();
    });
  return state.promise;
}
export async function removeCampaign(id: string, version?: number) {
  await pendingSaves.get(id)?.promise;
  const currentVersion = Math.max(
    acknowledgedVersions.get(id) ?? 0,
    version ?? 0,
  );
  const result = await request(
    `/api/team/campaigns/${encodeURIComponent(id)}${currentVersion ? `?version=${currentVersion}` : ""}`,
    z.object({ deleted: z.boolean() }),
    { method: "DELETE" },
  );
  if (!result.deleted)
    throw new Error("Could not disable the campaign. Refresh and try again.");
  return result;
}
export async function restoreCampaign(campaign: Campaign): Promise<Campaign> {
  const result = await request(
    `/api/team/campaigns/${encodeURIComponent(campaign.id)}/restore`,
    z.object({ campaign: campaignSchema }),
    {
      method: "POST",
      body: campaign.version ? { version: campaign.version } : {},
    },
  );
  if (result.campaign.version)
    acknowledgedVersions.set(campaign.id, result.campaign.version);
  return result.campaign;
}

let settingsVersion: number | undefined;
export const getSettingsSnapshot = async (signal?: AbortSignal) => {
  const snapshot = await loadSettings(signal);
  settingsVersion = snapshot.version;
  return snapshot;
};
export const getSettings = async () => (await getSettingsSnapshot()).settings;
export const saveSettings = async (settings: Settings) => {
  if (settingsVersion === undefined) await getSettings();
  const snapshot = await persistSettings(
    resolveSettings(settings),
    settingsVersion ?? 0,
  );
  settingsVersion = snapshot.version;
  return snapshot;
};

export async function reviewCampaign(
  id: string,
  action: string,
  details: Record<string, JsonValue> = {},
) {
  await pendingSaves.get(id)?.promise;
  const saved = (
    await request(
      `/api/team/campaigns/${encodeURIComponent(id)}/review`,
      z.object({ campaign: campaignSchema }),
      { method: "POST", body: { action, ...details } },
    )
  ).campaign;
  if (saved.version) acknowledgedVersions.set(saved.id, saved.version);
  return saved;
}
export async function bootstrapWorkspace() {
  const [campaigns, settingsSnapshot] = await Promise.all([
    getCampaigns(),
    getSettingsSnapshot(),
  ]);
  return { campaigns, settings: settingsSnapshot.settings, settingsSnapshot };
}
