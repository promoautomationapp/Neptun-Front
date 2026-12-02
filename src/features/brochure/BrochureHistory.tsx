import { useEffect, useState } from "react";
import { z } from "zod";
import { request } from "../../api/client";
import type { Campaign } from "../../domain/models";
import { activityActionLabel } from "../activity/ActivityPage";
import { getLanguage, t } from "./i18n";
import { Button, Modal } from "./Modals";
import { campaignSaveStatus, subscribeCampaignSaveStatus } from "./campaignSaveStatus";

const historySchema = z.object({
  events: z.array(
    z.object({
      id: z.string(),
      action: z.string(),
      actor: z.string(),
      occurredAt: z.iso.datetime(),
      page: z.number().nullable(),
      failed: z.boolean(),
    }),
  ),
});
type History = z.infer<typeof historySchema>;

export function BrochureHistory({
  campaign,
  onClose,
  onRestore,
}: {
  campaign: Campaign;
  onClose: () => void;
  onRestore: (id: string) => void;
}) {
  const [history, setHistory] = useState<History>();
  const [unavailable, setUnavailable] = useState(false);
  const stamp = new Intl.DateTimeFormat(
    getLanguage() === "sq" ? "sq-AL" : "en-GB",
    {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "Europe/Belgrade",
    },
  );
  useEffect(() => {
    const controller = new AbortController();
    let savedAt = campaignSaveStatus(campaign.id).savedAt;
    const refresh = () => {
      setUnavailable(false);
      void request(
        `/api/team/campaigns/${encodeURIComponent(campaign.id)}/history`,
        historySchema,
        { signal: controller.signal },
      )
        .then(setHistory)
        .catch(() => {
          if (!controller.signal.aborted) setUnavailable(true);
        });
    };
    refresh();
    const unsubscribe = subscribeCampaignSaveStatus(() => {
      const next = campaignSaveStatus(campaign.id).savedAt;
      if (!next || next === savedAt) return;
      savedAt = next;
      refresh();
    });
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      unsubscribe();
      window.removeEventListener("online", refresh);
    };
  }, [campaign.id, campaign.version]);
  const recovery = [...(campaign.brochureRecovery || [])].reverse();
  const currentProducts = new Set(
    campaign.products.map((product) => String(product.code)),
  );
  return (
    <Modal
      wide
      title={t("Brochure history")}
      kicker={campaign.name}
      onClose={onClose}
    >
      <div className="cs-detail-rows">
        <h4>{t("Deleted items")}</h4>
        {recovery.length === 0 && <p>{t("No deleted items to restore.")}</p>}
        <div className="cs-detail-row-list">
          {recovery.map((item) => {
            const present =
              item.kind === "product" &&
              item.products?.every((product) =>
                currentProducts.has(String(product.code)),
              );
            return (
              <div className="cs-detail-row-card" key={item.id}>
                <div className="cs-detail-row-heading">
                  <div>
                    <strong>{item.title}</strong>
                    <div>
                      {[
                        item.deletedBy,
                        stamp.format(new Date(item.deletedAt)),
                        item.kind === "product" && item.pageNumber
                          ? `${t("Page")} ${item.pageNumber}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                  </div>
                  {item.restoredAt || present ? (
                    <span>{t("Restored")}</span>
                  ) : (
                    <Button onClick={() => onRestore(item.id)}>
                      {t(
                        item.kind === "product"
                          ? "Restore product"
                          : "Restore page",
                      )}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <h4>{t("Recent activity")}</h4>
        {!history && (
          <p role="status">
            {t(
              unavailable
                ? "Activity is unavailable offline."
                : "Loading activity…",
            )}
          </p>
        )}
        {history?.events.length === 0 && (
          <p>{t("No activity recorded yet.")}</p>
        )}
        {history && (
          <ul>
            {history.events.map((event) => (
              <li key={event.id}>
                {[
                  activityActionLabel(event.action),
                  event.actor,
                  stamp.format(new Date(event.occurredAt)),
                  event.page ? `${t("Page")} ${event.page}` : "",
                  event.failed ? t("Failed") : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
