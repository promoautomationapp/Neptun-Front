import { apiFetch } from "../../api/client";
import type { Campaign } from "../../domain/models";
import {
  campaignSaveOwner,
  subscribeCampaignSaveOwner,
} from "./campaignDraftRecovery";
import { hasUnsavedCampaign } from "./campaignSaveStatus";
import { acknowledgedCampaignVersion } from "./teamStorage";

export type ExportFormat = "pdf" | "png" | "jpeg" | "print";

export function brochureExportSnapshot(
  campaign: Campaign,
  format: ExportFormat,
  page?: number,
  compression?: "compact" | "lossless",
) {
  const acknowledged = acknowledgedCampaignVersion(campaign.id);
  return {
    campaignId: campaign.id,
    format,
    page,
    compression,
    revision: Math.max(acknowledged ?? 0, campaign.version ?? 0) || undefined,
    pendingChanges: hasUnsavedCampaign(campaign.id),
  };
}

type ExportEvent = ReturnType<typeof brochureExportSnapshot> & {
  id: string;
  outcome: "started" | "failed";
  occurredAt: string;
};

const storagePrefix = "neptun-brochure-export:";
const pending = new Map<string, ExportEvent>();
const sending = new Set<string>();
let retry: ReturnType<typeof setTimeout> | undefined;

function ownerPrefix() {
  const owner = campaignSaveOwner();
  return owner ? storagePrefix + owner : null;
}

function flushExports() {
  const prefix = ownerPrefix();
  if (!prefix || navigator.onLine === false) return;
  try {
    for (const key of Object.keys(localStorage)) {
      const value = key.startsWith(prefix) && localStorage.getItem(key);
      if (value) pending.set(key, JSON.parse(value) as ExportEvent);
    }
  } catch {
    // The in-memory queue can send even when storage is unavailable.
  }
  for (const [key, { campaignId, ...event }] of pending) {
    if (!key.startsWith(prefix) || sending.has(key)) continue;
    sending.add(key);
    void apiFetch(
      `/api/team/campaigns/${encodeURIComponent(campaignId)}/exports`,
      {
        method: "POST",
        body: JSON.stringify(event),
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      },
    )
      .then((response) => {
        if (!response.ok && ![400, 403, 404, 410].includes(response.status)) {
          if (response.status !== 401) scheduleRetry();
          return;
        }
        pending.delete(key);
        try {
          localStorage.removeItem(key);
        } catch {
          /* Sent successfully. */
        }
      })
      .catch(scheduleRetry)
      .finally(() => sending.delete(key));
  }
}

function scheduleRetry() {
  if (retry || navigator.onLine === false || !ownerPrefix()) return;
  retry = setTimeout(() => {
    retry = undefined;
    flushExports();
  }, 30_000);
}

export function logBrochureExport(
  snapshot: ReturnType<typeof brochureExportSnapshot>,
  outcome: ExportEvent["outcome"] = "started",
) {
  const prefix = ownerPrefix();
  if (!prefix) return;
  const event = {
    ...snapshot,
    outcome,
    id: crypto.randomUUID(),
    occurredAt: new Date().toISOString(),
  };
  const key = prefix + event.id;
  pending.set(key, event);
  try {
    localStorage.setItem(key, JSON.stringify(event));
  } catch {
    /* Send from memory. */
  }
  flushExports();
}

if (typeof window !== "undefined") {
  window.addEventListener("online", flushExports);
  subscribeCampaignSaveOwner(flushExports);
}
