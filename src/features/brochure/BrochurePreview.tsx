import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Campaign, Settings } from "../../domain/models";
import { CoverPage, ProductPage, StoresPage, splitPages } from "./Brochure";
import { BackCoverPage } from "./BackCoverPage";
import { includesBackCover, includesStoresPage } from "./storesSelection";
import { t } from "./i18n";
import { resolveBrochureFormat } from "./brochureFormat";
import { BrochurePagination, revealPageThumbnail } from "./BrochurePagination";
import { useBrochureThumbnails } from "./useBrochureThumbnails";
import { BrochureZoomControls } from "./BrochureZoomControls";

export function BrochurePreview({
  campaign,
  settings,
  selected,
  onSelect,
  onClose,
  readOnly = false,
  onExport,
}: {
  campaign: Campaign;
  settings: Settings;
  selected: number;
  onSelect: (page: number) => void;
  onClose: () => void;
  readOnly?: boolean;
  onExport: (page: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pages = splitPages(campaign);
  const backIndex = pages.length + 1;
  const navigationPages = [
    { index: -1, label: t("Cover") },
    ...pages.map((page) => ({
      index: page.index,
      label: `${t("Page")} ${page.index + 2}`,
    })),
    ...(includesStoresPage(campaign)
      ? [{ index: pages.length, label: t("Stores & details") }]
      : []),
    ...(includesBackCover(campaign)
      ? [{ index: backIndex, label: t("Back cover") }]
      : []),
  ];
  const currentPage =
    navigationPages.filter(({ index }) => index <= selected).at(-1) ||
    navigationPages[0]!;
  const current = currentPage.index;
  const position = navigationPages.indexOf(currentPage);
  const count = navigationPages.length;
  const thumbnails = useBrochureThumbnails(strip, stage, current, navigationPages.length);
  const renderPage = (index: number) =>
    index === -1 ? (
      <CoverPage campaign={campaign} settings={campaign.brochureWorkflowVersion === 1 ? settings : undefined} />
    ) : index === backIndex ? (
      <BackCoverPage campaign={campaign} />
    ) : index === pages.length ? (
      <StoresPage campaign={campaign} settings={settings} />
    ) : (
      <ProductPage
        campaign={campaign}
        settings={settings}
        page={pages[index]!}
      />
    );
  useEffect(() => {
    const element = dialog.current;
    const focused = document.activeElement as HTMLElement | null;
    if (element?.showModal) element.showModal();
    else element?.setAttribute("open", "");
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element?.close?.();
      document.body.style.overflow = overflow;
      focused?.focus();
    };
  }, []);
  useEffect(() => {
    revealPageThumbnail(strip.current);
  }, [current]);
  return createPortal(
    <dialog
      ref={dialog}
      className="cs-brochure-preview-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={t("Brochure preview")}
      style={
        {
          "--brochure-preview-ratio": resolveBrochureFormat(campaign).ratio,
        } as React.CSSProperties
      }
      data-theme={document.documentElement.dataset.theme || "light"}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (
          (event.target as Element).closest(
            "input, textarea, select, [contenteditable='true']",
          )
        )
          return;
        if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
          event.preventDefault();
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? count - 1
                : Math.max(
                    0,
                    Math.min(
                      count - 1,
                      position + (event.key === "ArrowLeft" ? -1 : 1),
                    ),
                  );
          onSelect(navigationPages[next]!.index);
        }
      }}
    >
      <header className="cs-preview-dialog-header">
        <div>
          <span className="cs-eyebrow">{t("Brochure preview")}</span>
          <strong>{campaign.name}</strong>
        </div>
        <div className="cs-preview-header-controls">
          <BrochureZoomControls targetRef={dialog} />
          <BrochurePagination
            pages={navigationPages}
            selected={current}
            onSelect={onSelect}
          />
          <div className="cs-actions">
            <button
              type="button"
              className="cs-button secondary"
              aria-label={t("Download brochure")}
              title={t("Download brochure")}
              onClick={() => {
                onClose();
                onExport(position);
              }}
            >
              <span aria-hidden="true">↓</span>
              <span className="cs-preview-action-label">
                {t("Download brochure")}
              </span>
            </button>
            <button
              type="button"
              className="cs-button secondary"
              aria-label={t(readOnly ? "Back to brochure" : "Back to editing")}
              title={t(readOnly ? "Back to brochure" : "Back to editing")}
              onClick={onClose}
            >
              <span aria-hidden="true">✎</span>
              <span className="cs-preview-action-label">
                {t(readOnly ? "Back to brochure" : "Back to editing")}
              </span>
            </button>
          </div>
        </div>
      </header>
      <div className="cs-preview-dialog-body">
        <nav
          className="cs-preview-thumbnails"
          aria-label={t("Brochure pages")}
          ref={strip}
        >
          {navigationPages.map(({ index, label }, number) => (
            <button
              key={index}
              data-thumbnail-page={index}
              type="button"
              aria-label={label}
              aria-current={current === index ? "page" : undefined}
              onClick={() => onSelect(index)}
            >
              <span
                className="cs-preview-thumbnail-art"
                inert
                aria-hidden="true"
              >
                {thumbnails.has(index) && renderPage(index)}
              </span>
              <span>
                {String(number + 1).padStart(2, "0")} · {label}
              </span>
            </button>
          ))}
        </nav>
        <div className="cs-preview-dialog-stage" ref={stage}>
          <div className="cs-preview-dialog-paper" key={current}>
            {renderPage(current)}
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
