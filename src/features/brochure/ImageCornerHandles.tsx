import React, { useLayoutEffect, useState } from "react";
import { CornerHandles, type ResizeCorner } from "./resizeCorners";
import { measureWithoutRotation } from "./brochureRotation";
import { containedPhotoBox, visibleImageBounds } from "./screenGeometry";
import { t } from "./i18n";

export function ImageCornerHandles({
  imageRef,
  areaRef,
  revision,
  label,
  onResizeStep,
  onStart,
  onMove,
  onEnd,
  onCancel,
}: {
  imageRef: React.RefObject<HTMLImageElement | null>;
  areaRef: React.RefObject<HTMLDivElement | null>;
  revision: unknown;
  label: string;
  onResizeStep: (factor: number) => void;
  onStart: (
    event: React.PointerEvent<HTMLButtonElement>,
    corner: ResizeCorner,
  ) => void;
  onMove: React.PointerEventHandler<HTMLSpanElement>;
  onEnd: React.PointerEventHandler<HTMLSpanElement>;
  onCancel: React.PointerEventHandler<HTMLSpanElement>;
}) {
  const [positions, setPositions] = useState<
    Partial<Record<ResizeCorner, React.CSSProperties>>
  >({});
  useLayoutEffect(() => {
    const image = imageRef.current,
      area = areaRef.current;
    if (!image || !area) return;
    const card = area.closest<HTMLElement>(".brochure-product");
    if (!card) return;
    const update = () => {
      const group = image.parentElement;
      const parent = area.getBoundingClientRect();
      const containing = card.getBoundingClientRect();
      if (!parent.width || !parent.height) return;
      const frame = containedPhotoBox(
        measureWithoutRotation(group, () => image.getBoundingClientRect()),
        image.naturalWidth,
        image.naturalHeight,
        visibleImageBounds(image),
      );
      const angle = (Number(group?.dataset.rotationAngle || 0) * Math.PI) / 180;
      const [originX = 0, originY = 0] = group
        ? getComputedStyle(group).transformOrigin.split(" ").map(parseFloat)
        : [];
      const centerX = parent.left + originX * parent.width / (area.offsetWidth || parent.width);
      const centerY = parent.top + originY * parent.height / (area.offsetHeight || parent.height);
      const point = (x: number, y: number) => {
        const dx = x - centerX;
        const dy = y - centerY;
        return {
          left: `${((centerX + dx * Math.cos(angle) - dy * Math.sin(angle) - containing.left) / containing.width) * 100}%`,
          top: `${((centerY + dx * Math.sin(angle) + dy * Math.cos(angle) - containing.top) / containing.height) * 100}%`,
        };
      };
      const next = {
        "top-left": point(frame.left, frame.top),
        "top-right": point(frame.left + frame.width, frame.top),
        "bottom-left": point(frame.left, frame.top + frame.height),
        "bottom-right": point(frame.left + frame.width, frame.top + frame.height),
      };
      setPositions((current) =>
        JSON.stringify(current) === JSON.stringify(next) ? current : next,
      );
    };
    update();
    image.addEventListener("load", update);
    area.addEventListener("brochure-photo-clearance", update);
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(area);
    observer?.observe(card);
    observer?.observe(image);
    return () => {
      observer?.disconnect();
      image.removeEventListener("load", update);
      area.removeEventListener("brochure-photo-clearance", update);
    };
  }, [imageRef, areaRef, revision]);
  return (
    <span
      className="cs-image-corner-layer"
      data-export-hide="true"
      onPointerMove={onMove}
      onPointerUp={onEnd}
      onPointerCancel={onCancel}
      onLostPointerCapture={onCancel}
    >
      <CornerHandles
        label={label}
        positions={positions}
        onStart={onStart}
        className="cs-image-corner"
      />
      <span className="cs-photo-size-buttons" role="group" aria-label={t("Photo size")}>
        <button type="button" aria-label={`${t("Smaller photo")} · ${label}`} title={t("Smaller photo")} onClick={() => onResizeStep(1 / 1.05)}>
          <span aria-hidden="true">−</span>
        </button>
        <button type="button" aria-label={`${t("Larger photo")} · ${label}`} title={t("Larger photo")} onClick={() => onResizeStep(1.05)}>
          <span aria-hidden="true">+</span>
        </button>
      </span>
    </span>
  );
}
