import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Campaign } from "../../domain/models";
import { z } from "zod";
import { request, apiFetch } from "../../api/client";
import {
  campaignSaveStatus,
  subscribeCampaignSaveStatus,
} from "./campaignSaveStatus";
import { t } from "./i18n";
import { resumeBrochureSaves, retryCampaignSave, saveCampaignChanges } from "./teamStorage";
import {
  subscribeWorkspaceActivity,
  workspaceIsActive,
} from "../../shared/workspace-activity";
import "../../styles/campaign-activity-status.css";

const presence = z.object({
  participants: z.array(
    z.object({
      sessionId: z.string(),
      userId: z.string(),
      email: z.string(),
      name: z.string().default(""),
      mode: z.enum(["edit", "preview"]),
      pageLabel: z.string(),
    }),
  ),
});
type Participant = z.infer<typeof presence>["participants"][number];

export function CampaignActivityStatus({
  campaignId,
  campaign,
  mode,
  pageLabel,
  compact = false,
  onToast,
}: {
  campaignId: string;
  campaign?: Campaign;
  mode: "edit" | "preview";
  pageLabel: string;
  compact?: boolean;
  onToast?: (message: string) => void;
}) {
  const sessionId = useRef(crypto.randomUUID());
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [connectionError, setConnectionError] = useState("");
  const [now, setNow] = useState(Date.now);
  const save = useSyncExternalStore(
    subscribeCampaignSaveStatus,
    () => campaignSaveStatus(campaignId),
    () => campaignSaveStatus(campaignId),
  );
  useEffect(() => {
    if (!save.retryAt || save.retryAt <= Date.now()) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= save.retryAt!) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [save.retryAt]);
  const retrySeconds = Math.max(
    0,
    Math.ceil(((save.retryAt || 0) - now) / 1000),
  );
  useEffect(() => {
    const controller = new AbortController();
    let busy = false;
    const heartbeat = async () => {
      if (busy || !workspaceIsActive()) return;
      busy = true;
      try {
        const result = await request(
          `/api/team/campaigns/${encodeURIComponent(campaignId)}/presence`,
          presence,
          {
            method: "POST",
            body: { sessionId: sessionId.current, mode, pageLabel },
            signal: controller.signal,
          },
        );
        if (!controller.signal.aborted) {
          resumeBrochureSaves();
          setParticipants(
            result.participants.filter(
              (person) => person.sessionId !== sessionId.current,
            ),
          );
          setConnectionError("");
        }
      } catch (error) {
        if (!controller.signal.aborted)
          setConnectionError(
            error instanceof Error
              ? error.message
              : "Could not connect to the team service.",
          );
      } finally {
        busy = false;
      }
    };
    const unsubscribeActivity = subscribeWorkspaceActivity((active) => {
      if (active) void heartbeat();
    });
    void heartbeat();
    const timer = setInterval(() => void heartbeat(), 10_000);
    return () => {
      controller.abort();
      clearInterval(timer);
      unsubscribeActivity();
    };
  }, [campaignId, mode, pageLabel]);
  useEffect(() => {
    const leave = () => {
      void apiFetch(
        `/api/team/campaigns/${encodeURIComponent(campaignId)}/presence/${sessionId.current}`,
        { method: "DELETE", keepalive: true },
      ).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [campaignId]);
  const others = [
    ...new Map(
      participants
        .filter((person) => person.mode === "edit")
        .map((person) => [person.userId, person]),
    ).values(),
  ];
  return (
    <div
      className={`cs-brochure-status-bar ${compact ? "cs-save-indicator" : ""}`}
      data-export-hide="true"
      role="status"
      aria-live="polite"
    >
      {!compact && (
        <strong className="cs-brochure-mode">
          {mode === "edit" ? "✎ " : "◉ "}
          {t(mode === "edit" ? "Editing brochure" : "Preview only")}
        </strong>
      )}
      {compact && (
        <svg
          width="15"
          height="15"
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          aria-hidden="true"
        >
          {save.state === "saved" ? (
            <path d="m4 10 4 4 8-8" />
          ) : (
            <circle cx="10" cy="10" r="6" />
          )}
        </svg>
      )}
      <span className={`cs-save-status state-${save.state}`}>
        {t(
          save.state === "saving"
            ? retrySeconds > 0
              ? "Retrying save shortly…"
              : "Saving changes…"
            : save.state === "offline"
              ? save.message || "Saved on this device. Changes will sync when you’re online."
            : save.state === "conflict"
              ? "Changes could not be confirmed. Your edits are kept in this tab."
              : save.state === "error"
                ? "Changes could not be saved. Your edits are kept in this tab."
                : "Your changes are saved",
        )}
      </span>
      {(save.state === "error" ||
        save.state === "conflict" ||
        retrySeconds > 0) &&
        save.message && (
          <span className="cs-save-error-reason">{t(save.message)}</span>
        )}
      {save.state === "saved" && campaign?.version && (
        <small title={t("Shared version")}>v{campaign.version}{campaign.updatedAt && Number.isFinite(Date.parse(campaign.updatedAt))
          ? " · " + new Date(campaign.updatedAt).toLocaleTimeString([], { hour12: false }) : ""}</small>
      )}
      {compact && mode === "edit" && (
        <button
          className="cs-save-retry"
          type="button"
          onClick={() => {
            void saveCampaignChanges(campaignId, campaign)
              .then((state) => onToast?.(t(state === "offline"
                ? "Saved on this device. Changes will sync when you’re online."
                : "Your changes are saved")))
              .catch((error: unknown) =>
                onToast?.(t(error instanceof Error ? error.message : "Could not save changes.")),
              );
          }}
        >
          {t("Save changes")}
        </button>
      )}
      {save.state === "error" && !compact && (
        <button
          className="cs-save-retry"
          type="button"
          disabled={retrySeconds > 0}
          onClick={() => {
            void retryCampaignSave(campaignId).catch(() => {});
          }}
        >
          {t("Retry save")}
          {retrySeconds > 0 ? ` · ${retrySeconds}s` : ""}
        </button>
      )}
      {others.length > 0 && (
        <span className="cs-collaboration-status">
          {others.map((person) => person.name || person.email).join(", ")} ·{" "}
          {t("also editing this brochure")}
        </span>
      )}
      {connectionError && (
        <span className="cs-presence-unavailable">
          {t("Live team status unavailable")} · {t(connectionError)}
        </span>
      )}
    </div>
  );
}
