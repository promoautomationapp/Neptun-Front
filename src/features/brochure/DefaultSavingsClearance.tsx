import { useLayoutEffect, type RefObject } from "react";
import redGeometry from "./redPriceGeometry.json";
import { fitSavingsBesidePhotos } from "./applePhotoGeometry";
import { productArtworkPhotoBox } from "./ProductArtworkLayer";
import { requestedLayoutChanged } from "./layoutObservation";
import { hasManualBrochureOffset } from "./brochureRotation";
import "../../styles/default-savings-clearance.css";

/** Reserve the visible old-price band too: it extends above the SVG view box. */
export function DefaultSavingsClearance({
  photoAreaRef,
  enabled,
  reserveScreenLabels = false,
}: {
  photoAreaRef: RefObject<HTMLElement | null>;
  enabled: boolean;
  reserveScreenLabels?: boolean;
}) {
  useLayoutEffect(() => {
    const card =
      photoAreaRef.current?.closest<HTMLElement>(".brochure-product");
    if (!card || !enabled) return;
    const badge = card.querySelector<HTMLElement>(
      ".brochure-red-reference-saving, .brochure-saving",
    );
    const price = card.querySelector<HTMLElement>(".brochure-price");
    if (!badge || !price) return;
    const original = hasManualBrochureOffset(badge) ? "" : badge.style.translate;
    let offset = { x: 0, y: 0 };
    let queued = false;
    let disposed = false;
    let mutations: MutationObserver | undefined;
    const observe = () =>
      mutations?.observe(card, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeOldValue: true,
        attributeFilter: ["class", "style", "src", "data-name-divider-manual", "data-saving-manual"],
      });
    const update = () => {
      queued = false;
      if (disposed) return;
      mutations?.disconnect();
      try {
        if (hasManualBrochureOffset(badge)) return;
        // A first drag materializes this correction into the requested coordinates.
        if (badge.dataset.nameDividerManual === "true" || badge.dataset.savingManual === "true") {
          if (offset.x || offset.y) badge.style.translate = original;
          offset = { x: 0, y: 0 };
          return;
        }
        const cardBox = card.getBoundingClientRect();
        const scale = cardBox.width / (card.offsetWidth || cardBox.width);
        if (!scale || !cardBox.width) return;
        const primary = reserveScreenLabels || card.closest(".brochure-interior,.bf-interior")
          ? card.querySelector<HTMLImageElement>(".brochure-product-image")
          : null;
        const visible = productArtworkPhotoBox(primary, card);
        const artwork = visible || card.dataset.appleProduct === "true"
          ? badge.querySelector(".savings-circle-artwork")?.getBoundingClientRect()
          : null;
        const badgeBox = artwork?.width ? artwork : badge.getBoundingClientRect();
        const photoBox = photoAreaRef.current?.getBoundingClientRect();
        if (!photoBox) return;
        const priceBox = price.getBoundingClientRect();
        const svg = price.querySelector<SVGSVGElement>(
          ".red-reference-price-svg",
        );
        const svgBox = svg?.getBoundingClientRect();
        const priceTop = svgBox?.width
          ? svgBox.top +
            (Math.min(0, redGeometry.parts.oldBand.y) * svgBox.width) /
              redGeometry.parts.saleBand.width
          : priceBox.top;
        const pageWidth =
          card.closest(".brochure-page")?.getBoundingClientRect().width ||
          cardBox.width;
        const gap = (6 * pageWidth) / 1080;
        const originalTop = badgeBox.top - offset.y * scale;
        const screenLabels = reserveScreenLabels
          ? [...card.querySelectorAll<HTMLElement>(".screen-size-annotation")]
              .filter((label) => getComputedStyle(label).visibility !== "hidden")
              .map((label) => label.getBoundingClientRect())
              .filter(({ width, height }) => width > 0 && height > 0)
          : [];
        if (visible && !badge.querySelector(".savings-circle-artwork > image")) {
          const photoTop = cardBox.top + visible.y * cardBox.height / 100;
          const photoBottom = photoTop + visible.height * cardBox.height / 100;
          const minimum = Math.max(photoBox.top, photoTop) + gap;
          const maximum = priceTop - gap - badgeBox.height;
          if (maximum >= minimum) {
            const centered = (photoTop + priceTop - badgeBox.height) / 2;
            const top = Math.max(minimum, Math.min(maximum, centered));
            const photoRight = cardBox.left + (visible.x + visible.width) * cardBox.width / 100;
            const actualLeft = badgeBox.left - offset.x * scale;
            const right = Math.min(photoBox.right, cardBox.right);
            const side = Math.min(photoRight + gap, right - badgeBox.width - gap / 4);
            const sameHeight = top < photoBottom + gap && top + badgeBox.height > photoTop - gap;
            const shiftRight = sameHeight && side >= photoRight + gap / 4 && (reserveScreenLabels || side > actualLeft)
              ? (side - actualLeft) / scale
              : 0;
            const left = actualLeft + shiftRight * scale;
            if (!screenLabels.some((label) => label.left < left + badgeBox.width + gap && label.right > left - gap &&
              label.top < top + badgeBox.height + gap && label.bottom > top - gap)) {
              offset = { x: shiftRight, y: Math.round((top - originalTop) / scale * 1000) / 1000 };
              const translate = offset.x || offset.y ? `${offset.x}px ${offset.y}px` : original;
              if (badge.style.translate !== translate) badge.style.translate = translate;
              return;
            }
          }
        }
        const requestedBottom = badgeBox.bottom - offset.y * scale;
        const horizontalOverlap =
          badgeBox.right > priceBox.left && badgeBox.left < priceBox.right;
        const clearance = horizontalOverlap
          ? Math.min(0, (priceTop - gap - requestedBottom) / scale)
          : 0;
        const next = Math.max(
          clearance,
          (photoBox.top + gap - originalTop) / scale,
        );
        const requested = {
          x: (badgeBox.left - cardBox.left) / scale - offset.x,
          y: (originalTop - cardBox.top) / scale,
          width: badgeBox.width / scale,
          height: badgeBox.height / scale,
        };
        const photos = [
          ...card.querySelectorAll<HTMLImageElement>(
            ".brochure-product-image,.product-artwork-item > img:not(.bundle-screen-artwork)",
          ),
        ].flatMap((image) => {
          const box = productArtworkPhotoBox(image, card);
          return box
            ? [
                {
                  x: (box.x * cardBox.width) / scale / 100,
                  y: (box.y * cardBox.height) / scale / 100,
                  width: (box.width * cardBox.width) / scale / 100,
                  height: (box.height * cardBox.height) / scale / 100,
                },
              ]
            : [];
        });
        // Large bundles reserve a separate right-hand sidebar for the badge.
        // Keep that space available rather than pulling it back over the photos.
        const badgeBounds = photoAreaRef.current?.contains(badge)
          ? photoBox
          : cardBox;
        const fit = photos.length || screenLabels.length
          ? fitSavingsBesidePhotos(
              requested,
              {
                x: (badgeBounds.left - cardBox.left) / scale,
                y: (badgeBounds.top - cardBox.top) / scale,
                width: badgeBounds.width / scale,
                height:
                  Math.max(
                    0,
                    Math.min(badgeBounds.bottom, priceTop - gap) -
                      badgeBounds.top,
                  ) / scale,
              },
              screenLabels.map((rect) => ({
                x: (rect.left - cardBox.left) / scale,
                y: (rect.top - cardBox.top) / scale,
                width: rect.width / scale,
                height: rect.height / scale,
              })),
              photos,
              gap / scale,
            )
          : null;
        offset =
          fit && fit.scale >= 0.999999
            ? { x: fit.rect.x - requested.x, y: fit.rect.y - requested.y }
            : { x: 0, y: next };
        const translate =
          offset.x || offset.y ? `${offset.x}px ${offset.y}px` : original;
        if (badge.style.translate !== translate)
          badge.style.translate = translate;
      } finally {
        observe();
      }
    };
    const schedule = () => {
      if (!queued && !disposed) {
        queued = true;
        queueMicrotask(update);
      }
    };
    const resize =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(schedule)
        : undefined;
    resize?.observe(card);
    resize?.observe(badge);
    resize?.observe(price);
    if (typeof MutationObserver === "function")
      mutations = new MutationObserver((records) => {
        if (requestedLayoutChanged(records)) schedule();
      });
    card.addEventListener("load", schedule, true);
    void document.fonts?.ready.then(schedule);
    update();
    return () => {
      disposed = true;
      resize?.disconnect();
      mutations?.disconnect();
      card.removeEventListener("load", schedule, true);
      if (!hasManualBrochureOffset(badge)) badge.style.translate = original;
    };
  }, [photoAreaRef, enabled, reserveScreenLabels]);
  return null;
}
