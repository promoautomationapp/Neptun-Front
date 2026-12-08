import type { Campaign } from "../../domain/models";
import { hasUnsavedCampaign } from "./campaignSaveStatus";
import { ApiError } from "../../api/client";
import { withBrochureEditingAccess } from "./brochureEditingAccess";
// A refresh may start before a newly created or edited campaign is saved and
// finish afterward. Keep the current editor draft until the server catches up.
export function mergeCampaignSnapshots(
  current: Campaign[],
  remote: Campaign[],
  activeId: string | null,
  isEditing: boolean,
  missingActiveConfirmed = false,
) {
  // Failed drafts belong to the tab even after navigating to another section.
  // Keep every dirty brochure until its save is acknowledged or its deletion is confirmed.
  remote = remote.map((saved) => {
    const local = current.find((item) => item.id === saved.id);
    return local &&
      hasUnsavedCampaign(saved.id) &&
      !saved.disabledAt &&
      !local.disabledAt
      ? withBrochureEditingAccess({
          ...local,
          status: saved.status,
          reviewComments: saved.reviewComments,
          reviewHistory: saved.reviewHistory,
        }, saved)
      : saved;
  });
  for (const local of current)
    if (
      hasUnsavedCampaign(local.id) &&
      !local.disabledAt &&
      !remote.some((item) => item.id === local.id) &&
      !(missingActiveConfirmed && local.id === activeId)
    )
      remote.push(local);
  if (!isEditing || !activeId) return remote;
  const active = current.find((item) => item.id === activeId);
  if (!active) return remote;
  const saved = remote.find((item) => item.id === activeId);
  if (!saved) return missingActiveConfirmed ? remote : [active, ...remote];
  // Disable/restore are authoritative lifecycle changes, even when a local edit is dirty.
  if (saved.disabledAt || active.disabledAt) return remote;
  const localTime = Date.parse(active.updatedAt || "") || 0;
  const savedTime = Date.parse(saved.updatedAt || "") || 0;
  // Server revisions are authoritative even on a device with a fast clock.
  const keepLocal = active.version != null && saved.version != null && active.version !== saved.version
    ? active.version > saved.version
    : localTime > savedTime;
  return hasUnsavedCampaign(activeId) || keepLocal
    ? remote.map((item) =>
        item.id === activeId
          ? withBrochureEditingAccess({
              ...active,
              // Reviews belong to the server; refreshing a thread must not
              // discard design edits or acknowledge unseen remote edits.
              status: saved.status,
              reviewComments: saved.reviewComments,
              reviewHistory: saved.reviewHistory,
            }, saved)
          : item,
      )
    : remote;
}

/** A partial/stale list is not proof that an editor draft was disabled. Confirm persisted IDs directly. */
export async function confirmMissingCampaign(
  remote: Campaign[],
  active: Campaign | undefined,
  knownPersisted: boolean,
  fetchCampaign: (id: string) => Promise<Campaign>,
): Promise<{ remote: Campaign[]; confirmedMissingId: string | null }> {
  if (
    !active ||
    !knownPersisted ||
    remote.some((item) => item.id === active.id)
  )
    return { remote, confirmedMissingId: null };
  try {
    const saved = await fetchCampaign(active.id);
    return { remote: [saved, ...remote], confirmedMissingId: null };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404)
      return { remote, confirmedMissingId: active.id };
    // Authentication/network errors must leave current drafts intact.
    throw error;
  }
}
