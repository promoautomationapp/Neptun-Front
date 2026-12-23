import { useEffect, useRef, useState } from "react";
import type { CSSProperties, DragEvent, RefObject } from "react";
import type { Campaign, Product } from "../../domain/models";
import { resolveAsset } from "../../api/client";
import { coverProducts } from "./campaignPages";
import { driloninCoverPhoto } from "./driloninPresets";
import { includesBackCover, includesStoresPage } from "./storesSelection";
import { pageBackgroundColor } from "./pageBackground";
import { t } from "./i18n";
import { useBrochureThumbnails } from "./useBrochureThumbnails";
import { revealPageThumbnail } from "./BrochurePagination";

/** Lightweight page thumbnails keep navigation fast even in long brochures. */
export function BrochurePageNavigator({
  campaign,
  pages,
  selected,
  canvasRef,
  paused,
  onSelect,
  onSwapPages,
  draggingCode,
  overPage,
  onOverPage,
  onDropPage,
}: {
  campaign: Campaign;
  pages: { index: number; products: Product[] }[];
  selected: number;
  canvasRef?: RefObject<HTMLElement | null>;
  paused?: boolean;
  onSelect: (page: number) => void;
  onSwapPages?: (from: number, to: number) => void;
  draggingCode: string | null;
  overPage: number | null;
  onOverPage: (page: number | null) => void;
  onDropPage: (page: number, event: DragEvent<HTMLElement>) => void;
}) {
  const strip = useRef<HTMLElement>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [swapSource, setSwapSource] = useState<number | null>(null);
  const dragPage = useRef<number | null>(null);
  const canSwap = Boolean(onSwapPages && pages.length > 1);
  const swapping = canSwap && swapMode;
  function endSwap() {
    setSwapMode(false);
    setSwapSource(null);
    dragPage.current = null;
    onOverPage(null);
  }
  function choosePage(index: number, source = swapSource) {
    if (!swapping) return onSelect(index);
    if (!pages[index]) return;
    if (source === null || source === index) {
      setSwapSource(source === index ? null : index);
      return;
    }
    onSwapPages?.(source, index);
    endSwap();
  }
  const hasStores = includesStoresPage(campaign);
  const hasBack = includesBackCover(campaign);
  const backIndex = pages.length + 1;
  const entries = [
    { index: -1, label: t("Cover"), products: coverProducts(campaign) },
    ...pages.map((page) => ({
      ...page,
      label: `${t("Page")} ${page.index + 2}`,
    })),
    { index: pages.length, label: t("Stores & details"), products: [] },
    ...(hasBack
      ? [{ index: backIndex, label: t("Back cover"), products: [] }]
      : []),
  ];
  const included = entries.filter(
    (entry) => hasStores || entry.index !== pages.length,
  );
  const count = included.length;
  const thumbnails = useBrochureThumbnails(
    strip,
    canvasRef,
    selected,
    entries.length,
    paused,
  );
  const previous = included.filter((entry) => entry.index < selected).at(-1);
  const next = included.find((entry) => entry.index > selected);
  const position = included.findIndex((entry) => entry.index === selected);
  useEffect(() => {
    revealPageThumbnail(strip.current);
  }, [selected]);
  return (
    <div className="cs-page-navigator">
      <div className="cs-page-navigator-heading">
        <span>
          {t("Brochure pages")} <b>{count}</b>
        </span>
        {canSwap && (
          <button
            type="button"
            className="cs-swap-pages"
            aria-pressed={swapping}
            onClick={() => (swapping ? endSwap() : setSwapMode(true))}
          >
            {t("Swap pages")}
          </button>
        )}
        <div
          className="cs-inline-page-navigation"
          role="group"
          aria-label={t("Page navigation")}
        >
          <button
            type="button"
            disabled={!previous}
            onClick={() => previous && onSelect(previous.index)}
            aria-label={t("Previous page")}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="m12 5-5 5 5 5" />
            </svg>
          </button>
          <span>
            {position < 0 ? "—" : position + 1} / {count}
          </span>
          <button
            type="button"
            disabled={!next}
            onClick={() => next && onSelect(next.index)}
            aria-label={t("Next page")}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="m8 5 5 5-5 5" />
            </svg>
          </button>
        </div>
      </div>
      {swapping && (
        <p className="cs-page-swap-hint" role="status">
          {swapSource === null
            ? t("Drag one product page onto another, or select two pages.")
            : `${t("Choose a page to swap with")} ${t("Page")} ${swapSource + 2}.`}
        </p>
      )}
      <nav
        className="cs-pages-sidebar"
        aria-label={t("Brochure pages")}
        ref={strip}
        onKeyDown={(event) => {
          if (swapping && event.key === "Escape") {
            endSwap();
            return;
          }
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
          if (swapping) {
            const focused = Number(
              (event.target as HTMLElement).closest("button")?.dataset
                .thumbnailPage,
            );
            const target =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? pages.length - 1
                  : Math.max(
                      0,
                      Math.min(
                        pages.length - 1,
                        focused + (event.key === "ArrowLeft" ? -1 : 1),
                      ),
                    );
            strip.current
              ?.querySelector<HTMLButtonElement>(
                `[data-thumbnail-page="${target}"]`,
              )
              ?.focus();
            return;
          }
          const next =
            event.key === "Home"
              ? -1
              : event.key === "End"
                ? entries.at(-1)!.index
                : Math.max(
                    -1,
                    Math.min(
                      entries.at(-1)!.index,
                      selected + (event.key === "ArrowLeft" ? -1 : 1),
                    ),
                  );
          onSelect(next);
          const buttons =
            strip.current?.querySelectorAll<HTMLButtonElement>("button");
          buttons?.item(next + 1)?.focus();
        }}
      >
        {entries.map((entry) => {
          const excluded = entry.index === pages.length && !hasStores;
          const kind =
            entry.index === -1
              ? "cover"
              : entry.index === pages.length
                ? "stores"
                : entry.index === backIndex
                  ? "back"
                  : "product";
          const background = pageBackgroundColor(
            campaign,
            kind,
            campaign.pages?.[entry.index],
          );
          const pageNumber = included.indexOf(entry) + 1;
          const photo =
            kind === "cover"
              ? driloninCoverPhoto(campaign)
              : kind === "back"
                ? campaign.pageArtworks?.back?.find(
                    (layer) =>
                      layer.zIndex === 1 && layer.image && !layer.hidden,
                  )
                : undefined;
          const thumbnail =
            (photo?.hidden ? "" : photo?.image) ||
            (kind === "cover" ? campaign.coverImage : "");
          const canDrop = kind === "cover" || kind === "product";
          return (
            <button
              key={entry.index}
              data-thumbnail-page={entry.index}
              type="button"
              className={`${selected === entry.index ? "active" : ""} ${overPage === entry.index ? "cs-page-drop-target" : ""} ${excluded ? "cs-page-not-included" : ""}`}
              aria-label={`${entry.label}${excluded ? ` · ${t("Not included")}` : ""}`}
              aria-current={selected === entry.index ? "page" : undefined}
              disabled={swapping && kind !== "product"}
              aria-pressed={
                swapping && kind === "product"
                  ? swapSource === entry.index
                  : undefined
              }
              draggable={swapping && kind === "product"}
              onClick={() => choosePage(entry.index)}
              onDragStart={
                swapping && kind === "product"
                  ? (event) => {
                      dragPage.current = entry.index;
                      setSwapSource(entry.index);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData(
                        "application/x-neptun-brochure-page",
                        String(entry.index),
                      );
                    }
                  : undefined
              }
              onDragEnd={() => {
                dragPage.current = null;
                onOverPage(null);
              }}

              onDragOver={(event) => {
                if (
                  swapping
                    ? kind === "product" && dragPage.current !== null
                    : draggingCode && canDrop
                ) {
                  event.preventDefault();
                  onOverPage(entry.index);
                }
              }}
              onDragLeave={() => onOverPage(null)}
              onDrop={
                swapping
                  ? (event) => {
                      if (kind !== "product" || dragPage.current === null)
                        return;
                      event.preventDefault();
                      event.stopPropagation();
                      choosePage(entry.index, dragPage.current);
                    }
                  : canDrop
                    ? (event) => onDropPage(entry.index, event)
                    : undefined
              }
            >
              <span
                className="cs-page-miniature"
                style={
                  {
                    backgroundColor: background,
                    "--mini-columns":
                      entry.products.length === 1
                        ? 1
                        : entry.products.length > 4
                          ? 3
                          : 2,
                  } as CSSProperties
                }
                aria-hidden="true"
              >
                {kind === "cover" && (
                  <span className="cs-page-miniature-brand">NEPTUN</span>
                )}
                {thumbnail && thumbnails.has(entry.index) && (
                  <img
                    className="cs-page-miniature-cover"
                    src={resolveAsset(thumbnail)}
                    alt=""
                    draggable={false}
                    fetchPriority="low"
                  />
                )}
                <span className="cs-page-miniature-products">
                  {entry.products.slice(0, 8).map((product) => (
                    <span key={product.code}>
                      {product.image && thumbnails.has(entry.index) && (
                        <img
                          src={resolveAsset(product.image)}
                          alt=""
                          draggable={false}
                          fetchPriority="low"
                        />
                      )}
                      <i />
                    </span>
                  ))}
                </span>
                {kind === "stores" && (
                  <span className="cs-page-miniature-stores">
                    {Array.from({ length: 12 }, (_, index) => (
                      <i key={index} />
                    ))}
                  </span>
                )}
                <span className="cs-page-miniature-number">
                  {excluded ? "—" : String(pageNumber).padStart(2, "0")}
                </span>
              </span>
              <strong>{entry.label}</strong>
              <small>
                {excluded
                  ? t("Not included")
                  : kind === "product"
                    ? `${entry.products.length} ${t("products")}`
                    : kind === "cover"
                      ? "01"
                      : String(pageNumber).padStart(2, "0")}
              </small>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
