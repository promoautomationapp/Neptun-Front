import { useState } from "react";
import type { Campaign } from "../../domain/models";
import type { User } from "../auth/auth.api";
import { brochureEditingAccess } from "./brochureEditingAccess";
import { t } from "./i18n";
import {
  changeBrochureEditingAccess,
  saveCampaignChanges,
  type BrochureAccessAction,
} from "./teamStorage";

export function BrochureEditingControls({
  campaign,
  user,
  onSaved,
  onError,
}: {
  campaign: Campaign;
  user: User;
  onSaved: (campaign: Campaign) => void;
  onError: (error: unknown) => void;
}) {
  const [busy, setBusy] = useState(false);
  if (campaign.brochureWorkflowVersion !== 1) return null;
  const access = brochureEditingAccess(campaign, user);

  async function change(action: BrochureAccessAction) {
    setBusy(true);
    try {
      if (access.canEdit && action.action !== "pm-access")
        await saveCampaignChanges(campaign.id);
      onSaved(await changeBrochureEditingAccess(campaign.id, action));
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {(access.lock || !access.canEdit) && (
        <span role="status" className="cs-brochure-editing-status">
          {access.lock
            ? access.ownsLock
              ? t("You locked this brochure")
              : `${t("Brochure locked by")} ${access.lock.ownerName}`
            : t("Preview only")}
        </span>
      )}
      {(access.canLock || access.canUnlock) && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void change({ action: access.canUnlock ? "unlock" : "lock" })
          }
        >
          {t(access.canUnlock ? "Unlock brochure" : "Lock brochure")}
        </button>
      )}
      {access.canChangePmAccess && (
        <button
          type="button"
          aria-pressed={campaign.pmCanEditBrochure === true}
          disabled={busy}
          onClick={() =>
            void change({
              action: "pm-access",
              enabled: !campaign.pmCanEditBrochure,
            })
          }
        >
          {t(
            campaign.pmCanEditBrochure
              ? "Return PMs to preview mode"
              : "Allow PM editing",
          )}
        </button>
      )}
    </>
  );
}
