import { useEffect, useRef } from "react";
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
  draggingCode: string | null;
  overPage: number | null;
  onOverPage: (page: number | null) => void;
  onDropPage: (page: number, event: DragEvent<HTMLElement>) => void;
}) {
  const strip = useRef<HTMLElement>(null);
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
  const thumbnails = useBrochureThumbnails(strip, canvasRef, selected, entries.length, paused);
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
      <nav
        className="cs-pages-sidebar"
        aria-label={t("Brochure pages")}
        ref={strip}
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          event.preventDefault();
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
                    (layer) => layer.zIndex === 1 && layer.image && !layer.hidden,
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
              onClick={() => onSelect(entry.index)}
              onDragOver={(event) => {
                if (draggingCode && canDrop) {
                  event.preventDefault();
                  onOverPage(entry.index);
                }
              }}
              onDragLeave={() => onOverPage(null)}
              onDrop={
                canDrop ? (event) => onDropPage(entry.index, event) : undefined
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
