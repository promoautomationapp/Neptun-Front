import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import "../../styles/product-name-divider.css";
import type { ProductDesignDefaults } from "../settings/settings.schema";
import { hasManualBrochureOffset, measureWithoutRotation } from "./brochureRotation";

interface DividerPlacement {
  left: number;
  top: number;
  width: number;
  height: number;
}

const frameSelector = ".bf-product-frame, .cover-product-frame";

function textRects(element: Element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  const lines = typeof range.getClientRects === "function"
    ? [...range.getClientRects()].filter((line) => line.width > 0 && line.height > 0)
    : [];
  return lines.length ? lines : [element.getBoundingClientRect()];
}

function fitsCompactCaption(
  frame: HTMLElement,
  copy: HTMLElement,
  name: HTMLElement,
  pageWidth: number,
) {
  const current = frame.getBoundingClientRect();
  if (!current.width || !frame.parentElement) return false;
  const neighbors = Array.from(frame.parentElement.children).filter((peer) => {
    if (peer === frame || !peer.matches(`${frameSelector}, .brochure-product`)) return false;
    const box = peer.getBoundingClientRect();
    return box.width > 0 &&
      Math.abs(box.top - current.top) <= Math.min(box.height, current.height) * 0.08;
  });
  if (neighbors.length > 1) return false;
  const code = copy.querySelector(".brochure-product-code");
  const lines = textRects(name);
  const codeLines = code && getComputedStyle(code).display !== "none" ? textRects(code) : [];
  return lines.length === 1 && codeLines.length <= 1 &&
    lines[0]!.width + (codeLines[0]?.width ?? 0) + pageWidth * 0.008 <=
      copy.getBoundingClientRect().width;
}

// Bake the automatic name alignment into the first manual gesture so its
// displayed position is also the saved/reloaded position, without a jump.
export function materializeProductNameAlignment(
  copy: HTMLElement,
  pageWidth: number,
  visualScale: number,
) {
  const [x = "0", y = "0"] = copy.style.translate.trim().split(/\s+/);
  copy.dataset.nameDividerManual = "true";
  copy.style.translate = "";
  return {
    x: (((Number.parseFloat(x) || 0) * visualScale) / pageWidth) * 100,
    y: (((Number.parseFloat(y) || 0) * visualScale) / pageWidth) * 100,
  };
}

// Continue the sale/installment boundary after the printed name.
export function ProductNameDivider({
  rowRef,
  alignName = true,
  firstLine = false,
  keepCopyInFrame = false,
  compactCaption = false,
  copySelector = ".brochure-product-copy",
  defaults,
}: {
  rowRef: RefObject<HTMLElement | null>;
  alignName?: boolean;
  firstLine?: boolean;
  keepCopyInFrame?: boolean;
  compactCaption?: boolean;
  copySelector?: string;
  defaults?: ProductDesignDefaults["divider"];
}) {
  const [placement, setPlacement] = useState<DividerPlacement | null>(null);
  const marker = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (defaults?.visible === false && !compactCaption) return;
    const row =
      rowRef.current ??
      marker.current?.closest<HTMLElement>(".brochure-product-bottom");
    const copy = row?.querySelector<HTMLElement>(copySelector);
    const name = copy?.querySelector<HTMLElement>("[data-product-name]");
    if (!row || !copy || !name) return;
    const price = row.querySelector<HTMLElement>(".brochure-price");
    const card = row.closest<HTMLElement>(".brochure-product");
    const productFrame = card?.closest<HTMLElement>(frameSelector) ?? card;
    const page = row.closest(".brochure-page, .social-canvas");
    const specs = card?.querySelector<HTMLElement>(
      ':scope > .brochure-specs[data-detail-layout="strip"]',
    );
    const originalTranslate = hasManualBrochureOffset(copy) ? "" : copy.style.translate;
    const originalPriceTranslate = hasManualBrochureOffset(price) ? "" : price?.style.translate ?? "";
    if (!alignName) delete copy.dataset.nameDividerManual;
    let disposed = false;
    let frame: number | undefined;
    let nameCorrection = 0;
    let mutations: MutationObserver | undefined;
    const observe = () => {
      mutations?.observe(row, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [
          "style", "class", "data-name-divider-manual", "data-price-position-default",
        ],
      });
      if (compactCaption && productFrame?.parentElement)
        mutations?.observe(productFrame.parentElement, { childList: true });
    };
    const update = () => {
      frame = undefined;
      if (disposed) return;
      mutations?.disconnect();
      try {
        const pageWidth = page?.getBoundingClientRect().width ?? 0;
        if (card && productFrame && compactCaption) {
          const compact = fitsCompactCaption(productFrame, copy, name, pageWidth);
          card.toggleAttribute("data-short-product-caption", compact);
          const installment = price?.querySelector(
            '[data-offer-installment-band], .brochure-price-month, .reference-price-svg',
          )?.getBoundingClientRect();
          if (compact && specs && installment?.width) {
            const box = card.getBoundingClientRect();
            const scale = box.width / (card.offsetWidth || box.width);
            const available = (installment.left - specs.getBoundingClientRect().left - pageWidth * 0.006) / scale;
            if (available > 0) {
              specs.style.setProperty("--caption-detail-width", `${Math.floor(available * 100) / 100}px`);
            } else specs.style.removeProperty("--caption-detail-width");
          } else specs?.style.removeProperty("--caption-detail-width");
        }
        if (defaults?.visible === false) return;
        const native = row.querySelector<SVGGraphicsElement>(
          "[data-offer-price-divider]",
        );
        const sale = row.querySelector<HTMLElement>(
          ".brochure-price:not(.reference-price-card) > .brochure-price-sale",
        );
        const month = row.querySelector<HTMLElement>(
          ".brochure-price:not(.reference-price-card) > .brochure-price-month",
        );
        if (
          [copy, name, price].some(
            (element) => element?.dataset.rotationPreview,
          )
        )
          return;
        if (!native && !(sale && month)) {
          if (!hasManualBrochureOffset(copy) && copy.style.translate !== originalTranslate)
            copy.style.translate = originalTranslate;
          if (price && !hasManualBrochureOffset(price) && price.style.translate !== originalPriceTranslate)
            price.style.translate = originalPriceTranslate;
          nameCorrection = 0;
          setPlacement(null);
          return;
        }
        const naturalRowBox = row.getBoundingClientRect();
        // Black Friday's bottom row uses display:contents; its children and
        // this rule are positioned relative to the complete product instead.
        const anchor =
          naturalRowBox.width && naturalRowBox.height
            ? row
            : row.closest<HTMLElement>(".brochure-product") || row;
        const rowBox = anchor.getBoundingClientRect();
        if (!rowBox.width || !rowBox.height) return;
        const scale = rowBox.width / (anchor.offsetWidth || rowBox.width);
        const width = pageWidth || rowBox.width;
        const gap = ((defaults?.gap ?? 2) * width) / 1080;
        const rotatedPrice = Number(price?.dataset.rotationAngle);
        const { boundary, saleBox, monthBox } = measureWithoutRotation(
          price,
          () => ({
            boundary: native?.getBoundingClientRect(),
            saleBox: sale?.getBoundingClientRect(),
            monthBox: month?.getBoundingClientRect(),
          }),
        );
        if ((boundary && !boundary.width) || (!boundary && !saleBox?.width))
          return;
        const boundaryY = boundary
          ? boundary.top + boundary.height / 2
          : saleBox && monthBox
            ? (saleBox.bottom + monthBox.top) / 2
            : 0;
        let boundaryRight =
          rotatedPrice && price
            ? price.getBoundingClientRect().left - gap
            : (boundary?.right ?? saleBox?.right ?? rowBox.right);
        const printedRects = () =>
          [
            ...copy.querySelectorAll(
              "[data-product-name], .brochure-product-code, .brochure-warranty-line, .brochure-brand-mark",
            ),
          ].flatMap(textRects);
        const before = measureWithoutRotation(copy, () =>
          measureWithoutRotation(name, () => textRects(name).at(firstLine ? 0 : -1)!),
        );
        const moveName = alignName && copy.dataset.nameDividerManual !== "true" &&
          !hasManualBrochureOffset(copy) && !hasManualBrochureOffset(name);
        let ruleY = boundaryY;
        if (moveName || firstLine) {
          const style = getComputedStyle(name);
          const canvas = document.createElement("canvas").getContext("2d");
          let descent = 0;
          if (canvas) {
            canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
            const metrics = canvas.measureText("Hg");
            descent = Math.max(
              0,
              metrics.fontBoundingBoxDescent ??
                metrics.actualBoundingBoxDescent ??
                0,
            );
          }
          const baseline = before.bottom - descent * scale;
          const automaticPrice = firstLine && moveName &&
            price?.dataset.pricePositionDefault === "true" && !hasManualBrochureOffset(price) &&
            price.dataset.nameDividerManual !== "true";
          const priceOffset = automaticPrice
            ? Number.parseFloat(price.style.translate.split(" ")[1] || "0") || 0
            : 0;
          const naturalBoundaryY = boundaryY - priceOffset * scale;
          let alignedBaseline = baseline;
          if (moveName) {
            const specsTop = specs?.getBoundingClientRect().top;
            const copyBottom = firstLine
              ? Math.max(...printedRects().map((rect) => rect.bottom))
              : copy.getBoundingClientRect().bottom;
            const contentBottom = Math.min(
              specsTop !== undefined && specsTop >= rowBox.top ? specsTop : Infinity,
              keepCopyInFrame ? rowBox.bottom : Infinity,
            );
            const clearance = contentBottom - gap - copyBottom;
            const shift = Math.min(naturalBoundaryY - baseline, clearance);
            const correction = Math.round((shift / scale + nameCorrection) * 10000) / 10000;
            const translate = `0 ${correction}px`;
            if (copy.style.translate !== translate)
              copy.style.translate = translate;
            alignedBaseline += (correction - nameCorrection) * scale;
            nameCorrection = correction;
          }
          if (firstLine) {
            ruleY = alignedBaseline;
            if (automaticPrice && price) {
              const offset = Math.round(((ruleY - naturalBoundaryY) / scale) * 10000) / 10000;
              const translate = offset ? `0 ${offset}px` : originalPriceTranslate;
              if (price.style.translate !== translate) price.style.translate = translate;
            } else if (price && Math.abs(ruleY - boundaryY) > 1) {
              boundaryRight = price.getBoundingClientRect().left;
            }
          }
        }
        const height =
          defaults?.thickness != null
            ? (defaults.thickness * width) / 1080
            : boundary?.height || width / 1080;
        const lines = firstLine ? textRects(name).slice(0, 1) : textRects(name);
        const distance = (rect: DOMRect) =>
          Math.max(rect.top - ruleY, ruleY - rect.bottom, 0);
        const closest = Math.min(...lines.map(distance));
        const beside = lines.filter((line) => distance(line) <= closest + 0.1);
        const protectedRects = printedRects().filter(
          (rect) =>
            rect.top - gap <= ruleY + height / 2 &&
            rect.bottom + gap >= ruleY - height / 2,
        );
        const left = Math.max(
          rowBox.left,
          ...[...beside, ...protectedRects].map((rect) => rect.right + gap),
        );
        const right = Math.min(rowBox.right, boundaryRight);
        const next = {
          left: (left - rowBox.left) / scale,
          top: (ruleY - height / 2 - rowBox.top) / scale,
          width: Math.max(0, right - left) / scale,
          height: height / scale,
        };
        setPlacement((current) =>
          JSON.stringify(current) === JSON.stringify(next) ? current : next,
        );
      } finally {
        observe();
      }
    };
    const queueUpdate = () => {
      if (frame === undefined && !disposed)
        frame = requestAnimationFrame(update);
    };
    const resize =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(queueUpdate)
        : undefined;
    resize?.observe(row);
    if (card) resize?.observe(card);
    resize?.observe(copy);
    if (price) resize?.observe(price);
    if (typeof MutationObserver === "function")
      mutations = new MutationObserver(queueUpdate);
    row
      .closest(".brochure-product")
      ?.addEventListener("brochure-photo-clearance", queueUpdate);
    void document.fonts?.ready.then(queueUpdate);
    update();
    return () => {
      disposed = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      resize?.disconnect();
      mutations?.disconnect();
      if (compactCaption) card?.removeAttribute("data-short-product-caption");
      specs?.style.removeProperty("--caption-detail-width");
      row
        .closest(".brochure-product")
        ?.removeEventListener("brochure-photo-clearance", queueUpdate);
      if (!hasManualBrochureOffset(copy)) copy.style.translate = originalTranslate;
      if (price && !hasManualBrochureOffset(price)) price.style.translate = originalPriceTranslate;
    };
  }, [
    rowRef,
    alignName,
    firstLine,
    keepCopyInFrame,
    compactCaption,
    copySelector,
    defaults?.visible,
    defaults?.thickness,
    defaults?.gap,
  ]);
  return (
    <span
      ref={marker}
      className="brochure-product-name-divider"
      data-active={
        defaults?.visible !== false && placement && placement.width > 0
          ? "true"
          : undefined
      }
      style={
        defaults?.visible !== false && placement && placement.width > 0
          ? {
              left: placement.left,
              top: placement.top,
              width: placement.width,
              height: placement.height,
            }
          : { display: "none" }
      }
      aria-hidden="true"
    />
  );
}
