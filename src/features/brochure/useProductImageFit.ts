import React, { type RefObject } from "react";
import type { Placement } from "../../domain/models";
import { visibleImageBounds } from "./screenGeometry";
import { productImageFit, type ImageFitPlacement } from "./productImageFit";

// Fit the visible product in the existing photo slot. This changes only the
// display transform; the full-resolution image and saved layout stay intact.
export function useProductImageFit({
  imageRef,
  wrapRef,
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
      ? wrap.closest(".brochure-product")?.querySelector<HTMLElement>(".brochure-product-copy")
      : undefined;
    const update = () => {
      if (!image.complete || !image.naturalWidth || !image.naturalHeight)
        return;
      const imageStyle = getComputedStyle(image);
      const wrapStyle = getComputedStyle(wrap);
      const fullHeight = parseFloat(wrapStyle.height);
      const frame = wrap.getBoundingClientRect();
      const captionTop = Math.min(Infinity, ...Array.from(
        caption?.querySelectorAll(".brochure-brand-mark, .apple-authorised-reseller, [data-product-name]") || [],
        (element) => element.getBoundingClientRect(),
      ).filter((rect) => rect.width && rect.height && rect.top > frame.top).map((rect) => rect.top));
      const visualScale = frame.height / fullHeight;
      const usableHeight = visualScale > 0 && Number.isFinite(captionTop)
        ? Math.max(1, Math.min(fullHeight, (captionTop - frame.top) / visualScale - 2))
        : fullHeight;
      const yRatio = usableHeight > 0 ? fullHeight / usableHeight : 1;
      const requested = placement ? { ...base, ...placement } : base;
      const value = productImageFit({
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
        // A small edge clearance retains soft alpha edges and fine details.
        imageBoxWidth: parseFloat(imageStyle.width),
        imageBoxHeight: parseFloat(imageStyle.height),
        wrapWidth: parseFloat(wrapStyle.width),
        wrapHeight: usableHeight,
        bounds: visibleImageBounds(image),
        base: { ...requested, y: placement ? requested.y * yRatio : requested.y },
        preservePlacement: Boolean(placement),
        padding: 0.015,
        externalAnnotation,
        allowOverflow,
        fitAvailableFrame,
        sizeRatio,
      });
      value.y /= yRatio;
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
    const mutations = caption && typeof MutationObserver === "function"
      ? new MutationObserver(update)
      : undefined;
    if (caption) mutations?.observe(caption, { attributes: true, attributeFilter: ["style", "class"], childList: true, subtree: true, characterData: true });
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
  ]);
  return React.useMemo(
    () =>
      fitted && fitted.source === source
        ? fitted.value
        : { ...base, ...placement, scale: (placement?.scale ?? base.scale) * sizeRatio },
    [placement, fitted, source, base.x, base.y, base.scale, sizeRatio],
  );
}
