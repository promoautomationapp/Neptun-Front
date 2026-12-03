import { useRef, useState, type PointerEvent } from "react";
import type { Artwork, BannerContentPlacement } from "../../domain/models";
import {
  resizeFromCorner,
  type ResizeCorner,
  type ResizeFrame,
} from "./resizeCorners";

export const defaultBannerPlacement: BannerContentPlacement = {
  x: 0,
  y: 0,
  scale: 1,
};
export const minimumBannerScale = 0.01;
export type BannerPlacementField =
  | "bannerOfferPlacement" | "bannerPhotoPlacement" | "bannerSavingsOffset"
  | "bannerBackgroundPlacement" | "bannerCopyPlacement" | "bannerPricePlacement"
  | "bannerDetailsPlacement" | "bannerSavingsPlacement";

interface BannerGesture {
  field: BannerPlacementField;
  pointerId: number;
  startX: number;
  startY: number;
  center: BannerContentPlacement;
  units: number;
  angle: number;
  frame: ResizeFrame;
  corner?: ResizeCorner;
  next?: BannerContentPlacement;
}

export function bannerPlacementTransform(placement?: BannerContentPlacement) {
  if (!placement) return;
  return `translate(${placement.x}cqw, ${placement.y}cqw) scale(${placement.scale})`;
}

export function useBannerPlacement(
  artwork: Artwork,
  onChange?: (changes: Partial<Artwork>) => void,
) {
  const drag = useRef<BannerGesture | null>(null);
  const [preview, setPreview] = useState<{
    field: BannerPlacementField;
    placement: BannerContentPlacement;
  }>();

  function start(
    event: PointerEvent<HTMLElement>,
    field: BannerPlacementField,
    element: HTMLElement | null,
    corner?: ResizeCorner,
  ) {
    if (!onChange || event.button !== 0 || !element || drag.current) return;
    const page = element.closest<HTMLElement>(".brochure-banner-offer-slot, .brochure-page");
    const pageWidth = page?.offsetWidth;
    const visualWidth = page?.getBoundingClientRect().width;
    if (!pageWidth || !visualWidth) return;
    const center = { ...defaultBannerPlacement, ...savedPlacement(field) };
    const width = (element.offsetWidth / pageWidth) * 100 * center.scale;
    const height = (element.offsetHeight / pageWidth) * 100 * center.scale;
    if (corner && (!width || !height)) return;
    const parentScale =
      field === "bannerOfferPlacement" || field === "bannerBackgroundPlacement"
        ? 1
        : (artwork.bannerOfferPlacement?.scale ?? 1);
    drag.current = {
      field,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      center,
      units: (visualWidth * parentScale) / 100,
      angle: (-(artwork.rotation ?? 0) * Math.PI) / 180,
      frame: {
        x: center.x - width / 2,
        y: center.y - height / 2,
        width,
        height,
      },
      corner,
    };
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function savedPlacement(field: BannerPlacementField) {
    return field === "bannerSavingsPlacement" && !artwork.bannerSavingsPlacement && artwork.bannerSavingsOffset
      ? { ...artwork.bannerSavingsOffset, scale: 1 }
      : artwork[field];
  }

  function move(event: PointerEvent) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    event.stopPropagation();
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.next && Math.hypot(dx, dy) < 3) return;
    const { center, frame, angle, units, corner } = gesture;
    const x = (dx * Math.cos(angle) - dy * Math.sin(angle)) / units;
    const y = (dx * Math.sin(angle) + dy * Math.cos(angle)) / units;
    let placement = { ...center, x: center.x + x, y: center.y + y };
    if (corner) {
      const resized = resizeFromCorner(frame, x, y, corner, {
        lockAspect: true,
        minWidth: (frame.width / center.scale) * minimumBannerScale,
        minHeight: (frame.height / center.scale) * minimumBannerScale,
      });
      placement = {
        x: resized.x + resized.width / 2,
        y: resized.y + resized.height / 2,
        scale: (center.scale * resized.width) / frame.width,
      };
    }
    gesture.next = placement;
    setPreview({ field: gesture.field, placement });
  }

  function finish(event: PointerEvent, save: boolean) {
    const gesture = drag.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    event.stopPropagation();
    drag.current = null;
    setPreview(undefined);
    if (save && gesture.next) {
      const { x, y } = gesture.next;
      onChange?.(
        gesture.field === "bannerSavingsOffset"
          ? { bannerSavingsOffset: { x, y } }
          : { [gesture.field]: gesture.next },
      );
    }
  }

  return {
    start,
    move,
    finish,
    current(field: Exclude<BannerPlacementField, "bannerSavingsOffset">) {
      const value = preview?.field === field ? preview.placement : savedPlacement(field);
      return value && { ...defaultBannerPlacement, ...value };
    },
    offer:
      preview?.field === "bannerOfferPlacement"
        ? preview.placement
        : artwork.bannerOfferPlacement,
    photo:
      preview?.field === "bannerPhotoPlacement"
        ? preview.placement
        : artwork.bannerPhotoPlacement,
    savings:
      preview?.field === "bannerSavingsOffset"
        ? preview.placement
        : artwork.bannerSavingsOffset,
  };
}
