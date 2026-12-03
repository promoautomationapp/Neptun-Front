import React, { type RefObject } from "react";
import type { Bounds, Placement } from "../../domain/models";
import { containedPhotoBox, visibleImageBounds } from "./screenGeometry";
import {
  clearProductPhotoPrice,
  productImageFit,
  type ImageFitPlacement,
} from "./productImageFit";

function fitAbovePrice(
  value: ImageFitPlacement,
  image: HTMLImageElement,
  imageWidth: number,
  imageHeight: number,
  width: number,
  height: number,
  frame: DOMRect,
  visible: Bounds | null,
  price: HTMLElement,
) {
  if (
    ![width, height, frame.width, frame.height, imageWidth, imageHeight].every(
      (size) => size > 0,
    )
  )
    return value;
  const xScale = frame.width / width;
  const yScale = frame.height / height;
  const groupStyle =
    image.parentElement && getComputedStyle(image.parentElement);
  const [offsetX, offsetY] = (groupStyle?.translate || "")
    .split(/\s+/)
    .map(parseFloat);
  const anchor = {
    x: (value.x * width) / 100 + (offsetX || 0),
    y: (value.y * height) / 100 + (offsetY || 0),
  };
  const photo = containedPhotoBox(
    {
      left: anchor.x - (imageWidth * value.scale) / 2,
      top: anchor.y - (imageHeight * value.scale) / 2,
      width: imageWidth * value.scale,
      height: imageHeight * value.scale,
    },
    image.naturalWidth,
    image.naturalHeight,
    visible,
  );
  const angle = ((parseFloat(groupStyle?.rotate || "") || 0) * Math.PI) / 180;
  const corners = [photo.left, photo.left + photo.width].flatMap((x) =>
    [photo.top, photo.top + photo.height].map((y) => ({
      x:
        anchor.x +
        Math.cos(angle) * (x - anchor.x) -
        Math.sin(angle) * (y - anchor.y),
      y:
        anchor.y +
        Math.sin(angle) * (x - anchor.x) +
        Math.cos(angle) * (y - anchor.y),
    })),
  );
  const x = Math.min(...corners.map((corner) => corner.x));
  const y = Math.min(...corners.map((corner) => corner.y));
  const bands = [
    ...price.querySelectorAll(
      "[data-offer-regular-band], [data-offer-sale-band], [data-offer-installment-band], .reference-price-svg, .brochure-price-top del, .brochure-price-sale, .brochure-price-month",
    ),
  ];
  const priceBands = (bands.length ? bands : [price])
    .map((band) => band.getBoundingClientRect())
    .filter((box) => box.width > 0 && box.height > 0)
    .map((box) => ({
      x: (box.left - frame.left) / xScale,
      y: (box.top - frame.top) / yScale,
      width: box.width / xScale,
      height: box.height / yScale,
    }));
  return clearProductPhotoPrice(
    value,
    {
      x,
      y,
      width: Math.max(...corners.map((corner) => corner.x)) - x,
      height: Math.max(...corners.map((corner) => corner.y)) - y,
    },
    anchor,
    { x: 0, y: 0, width, height },
    priceBands,
    4,
  );
}

// Fit the visible product in the existing photo slot. This changes only the
// display transform; the full-resolution image and saved layout stay intact.
export function useProductImageFit({
  imageRef,
  wrapRef,
  priceRowRef,
  source,
  ready,
  base,
  placement,
  externalAnnotation = false,
  allowOverflow = false,
  fitAvailableFrame = false,
  sizeRatio = 1,
  keepAboveCaption = false,
}: {
  imageRef: RefObject<HTMLImageElement | null>;
  wrapRef: RefObject<HTMLDivElement | null>;
  priceRowRef?: RefObject<HTMLDivElement | null>;
  source?: string;
  ready: number;
  base: ImageFitPlacement;
  placement?: Placement | null;
  externalAnnotation?: boolean;
  allowOverflow?: boolean;
  fitAvailableFrame?: boolean;
  sizeRatio?: number;
  keepAboveCaption?: boolean;
}) {
  const [fitted, setFitted] = React.useState<{
    source?: string;
    value: ImageFitPlacement;
  } | null>(null);
  React.useLayoutEffect(() => {
    const image = imageRef.current;
    const wrap = wrapRef.current;
    if (!image || !wrap) return;
    const caption = keepAboveCaption
      ? wrap
          .closest(".brochure-product")
          ?.querySelector<HTMLElement>(".brochure-product-copy")
      : undefined;
    const priceRow = priceRowRef?.current;
    const update = () => {
      if (!image.complete || !image.naturalWidth || !image.naturalHeight)
        return;
      const imageStyle = getComputedStyle(image);
      const wrapStyle = getComputedStyle(wrap);
      const fullHeight = parseFloat(wrapStyle.height);
      const frame = wrap.getBoundingClientRect();
      const captionTop = Math.min(
        Infinity,
        ...Array.from(
          caption?.querySelectorAll(
            ".brochure-brand-mark, .apple-authorised-reseller, [data-product-name]",
          ) || [],
          (element) => element.getBoundingClientRect(),
        )
          .filter((rect) => rect.width && rect.height && rect.top > frame.top)
          .map((rect) => rect.top),
      );
      const visualScale = frame.height / fullHeight;
      const usableHeight =
        visualScale > 0 && Number.isFinite(captionTop)
          ? Math.max(
              1,
              Math.min(fullHeight, (captionTop - frame.top) / visualScale - 2),
            )
          : fullHeight;
      const yRatio = usableHeight > 0 ? fullHeight / usableHeight : 1;
      const requested = placement ? { ...base, ...placement } : base;
      const width = parseFloat(wrapStyle.width);
      const imageWidth = parseFloat(imageStyle.width);
      const imageHeight = parseFloat(imageStyle.height);
      const visible = visibleImageBounds(image);
      let value = productImageFit({
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        // A small edge clearance retains soft alpha edges and fine details.
        imageBoxWidth: imageWidth,
        imageBoxHeight: imageHeight,
        wrapWidth: width,
        wrapHeight: usableHeight,
        bounds: visible,
        base: {
          ...requested,
          y: placement ? requested.y * yRatio : requested.y,
        },
        preservePlacement: Boolean(placement),
        padding: 0.015,
        externalAnnotation,
        allowOverflow,
        fitAvailableFrame,
        sizeRatio,
      });
      value.y /= yRatio;
      const price = priceRow?.querySelector<HTMLElement>(
        ".brochure-price:not(.missing)",
      );
      if (price)
        value = fitAbovePrice(
          value,
          image,
          imageWidth,
          imageHeight,
          width,
          fullHeight,
          frame,
          visible,
          price,
        );
      setFitted((previous) =>
        previous &&
        previous.source === source &&
        (["x", "y", "scale"] as const).every(
          (key) => Math.abs(previous.value[key] - value[key]) < 0.00001,
        )
          ? previous
          : { source, value },
      );
    };
    const observer =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(update)
        : undefined;
    observer?.observe(wrap);
    observer?.observe(image);
    if (caption) observer?.observe(caption);
    if (priceRow) observer?.observe(priceRow);
    const price = priceRow?.querySelector(".brochure-price");
    if (price) observer?.observe(price);
    const mutations =
      (caption || priceRow) && typeof MutationObserver === "function"
        ? new MutationObserver(update)
        : undefined;
    const observeChanges = {
      attributes: true,
      attributeFilter: ["style", "class", "d", "viewBox"],
      childList: true,
      subtree: true,
      characterData: true,
    };
    if (priceRow) {
      mutations?.observe(priceRow, observeChanges);
      if (image.parentElement)
        mutations?.observe(image.parentElement, {
          attributes: true,
          attributeFilter: ["style", "data-rotation-angle"],
        });
    } else if (caption) mutations?.observe(caption, observeChanges);
    update();
    return () => {
      observer?.disconnect();
      mutations?.disconnect();
    };
  }, [
    source,
    ready,
    placement,
    externalAnnotation,
    allowOverflow,
    fitAvailableFrame,
    sizeRatio,
    keepAboveCaption,
    base.x,
    base.y,
    base.scale,
    imageRef,
    wrapRef,
    priceRowRef,
  ]);
  return React.useMemo(
    () =>
      fitted && fitted.source === source
        ? fitted.value
        : {
            ...base,
            ...placement,
            scale: (placement?.scale ?? base.scale) * sizeRatio,
          },
    [placement, fitted, source, base.x, base.y, base.scale, sizeRatio],
  );
}
