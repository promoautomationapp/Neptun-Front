import type { CSSProperties } from "react";
import type { Product, ScreenAnnotationPlacement } from "../../domain/models";
import { otherScreenKind } from "./tvSpecs";
import { laptopBezelInset } from "./screenGeometry";
import { isAppleProduct, isMobilePhone } from "./productTypes";

export type { ScreenAnnotationPlacement } from "../../domain/models";
export type ScreenAnnotationType = "television" | "phone" | "other";
export interface AnnotationBox {
  left: number;
  top: number;
  width: number;
  height: number;
}
export interface ResolvedScreenAnnotationPlacement extends ScreenAnnotationPlacement {
  x: number;
  y: number;
  scale: number;
}

export const TV_ANNOTATION_SCREEN_WIDTH = 0.33;
export const TV_ANNOTATION_DEFAULT_SCALE = 0.9;
export const TV_ANNOTATION_INSET_PX = 2;
export const SCREEN_ANNOTATION_CANONICAL_WIDTH = 1080;
const otherAnnotationWidthRatio = 0.2147013;
const otherAnnotationHeightRatio = 0.3067161428571429;
const guideAnchorX = 33.3868950515 / 67.1693479534;
const guideAnchorY = 30.1451137381 / 34.9477117807;
const horizontalGuideY = 25.7483815485 / 34.9477117807;
// Keep the arrow clear of the hardware edge. This is 6px beside the reference
// 400×280 photo; photo-relative sizing keeps the same breathing room at zoom.
const otherAnnotationHorizontalGapRatio = 6 / 85.88052;
const otherAnnotationVerticalGapRatio = 2 / 85.88052;

// A saved coordinate or scale is a deliberate manual edit. Apply the new
// default only to fields the user has not already adjusted.
export function resolveScreenAnnotationPlacement(
  type: ScreenAnnotationType,
  saved?: ScreenAnnotationPlacement,
  televisionInsetPx = TV_ANNOTATION_INSET_PX,
): ResolvedScreenAnnotationPlacement {
  const manual =
    saved &&
    (Number.isFinite(saved.x) ||
      Number.isFinite(saved.y) ||
      (Number.isFinite(saved.scale) && Number(saved.scale) > 0));
  saved ||= {};
  const television = type === "television";
  const inset = (televisionInsetPx / SCREEN_ANNOTATION_CANONICAL_WIDTH) * 100;
  return {
    ...saved,
    ...(type === "television"
      ? {
          textPosition:
            saved.textPosition || (manual ? "original" : "balanced"),
        }
      : {}),
    x: Number.isFinite(saved.x) ? saved.x! : television ? -inset : 0,
    y: Number.isFinite(saved.y) ? saved.y! : television ? inset : 0,
    scale:
      Number.isFinite(saved.scale) && saved.scale! > 0
        ? saved.scale!
        : television
          ? TV_ANNOTATION_DEFAULT_SCALE
          : 1,
  };
}

export function screenAnnotationPlacementStyle(
  type: ScreenAnnotationType,
  saved: ScreenAnnotationPlacement = {},
): CSSProperties {
  const { x, y, scale } = resolveScreenAnnotationPlacement(type, saved);
  return {
    transform: `translate(${x}cqw,${y}cqw) scale(${scale})`,
    transformOrigin: "top right",
  };
}

export function photoAnchoredAnnotationStyle(
  type: ScreenAnnotationType,
  scale: number,
  televisionVariant: "default" | "black-friday",
  monitor = false,
  placement?: ScreenAnnotationPlacement,
): CSSProperties {
  const offsetX = Number.isFinite(placement?.photoOffsetX) ? placement!.photoOffsetX! : 0;
  const offsetY = Number.isFinite(placement?.photoOffsetY) ? placement!.photoOffsetY! : 0;
  if (type === "television") {
    const inset = televisionVariant === "black-friday" ? 3 : 1;
    return {
      transform: `translate(${offsetX - inset}%, ${offsetY + inset}%) scale(${scale})`,
      transformOrigin: "top right",
    };
  }
  return {
    transform: `${offsetX || offsetY ? `translate(${offsetX}%, ${offsetY}%) ` : ""}scale(${scale})`,
    transformOrigin: `${guideAnchorX * 100}% ${(monitor ? horizontalGuideY : guideAnchorY) * 100}%`,
  };
}

// Callers measure the native screen in their own (possibly preview-scaled)
// coordinates. The shared annotation applies its proportional adjustment once.
export function televisionAnnotationBaseBox(
  screen: AnnotationBox,
): AnnotationBox {
  const side = screen.width * TV_ANNOTATION_SCREEN_WIDTH;
  return {
    left: screen.left + screen.width - side,
    top: screen.top,
    width: side,
    height: side,
  };
}

export function usesPhoneCornerAnnotation(product: Partial<Product>): boolean {
  return isMobilePhone(product) && !isAppleProduct(product);
}

// Keep this entry point for saved phone placements. Phones use the same
// external measurement guide as other non-TV screens, never a photo corner.
export function phoneAnnotationBaseBox(photo: AnnotationBox): AnnotationBox {
  return otherScreenAnnotationBaseBox(photo);
}

/** Keep the tablet/laptop guide beside and proportional to the visible photo.
 * Ratios retain the reference guide beside a 400 × 280 photo and shrink it
 * with small inset photos. The arrow is at x=33.3869 in the native artwork.
 * The optional page width remains accepted for existing callers; it no longer
 * determines the photo's annotation size. Manual placement stays in page cqw. */
export function otherScreenAnnotationBaseBox(
  photo: AnnotationBox,
  _pageWidth?: number,
): AnnotationBox {
  const width = Math.min(
    photo.width * otherAnnotationWidthRatio,
    photo.height * otherAnnotationHeightRatio,
  );
  const horizontalGap = width * otherAnnotationHorizontalGapRatio;
  const verticalGap = width * otherAnnotationVerticalGapRatio;
  const height = width * (34.9477117807 / 67.1693479534);
  return {
    left:
      photo.left +
      photo.width +
      horizontalGap -
      width * guideAnchorX,
    top: photo.top - verticalGap * 2 - height * guideAnchorY,
    width,
    height,
  };
}

// Old manual offsets were measured from the full silhouette. Keep their
// original reference when reopening a design or starting another drag.
export function usesLaptopBezel(product: Partial<Product>) {
  return Boolean(otherScreenKind(product) === "laptop" &&
    (!product.screenAnnotationPlacement || product.screenAnnotationPlacement.laptopBezel));
}

export function deviceAnnotationBox(product: Product, photo: AnnotationBox, image: HTMLImageElement, enabled: boolean) {
  const base = otherScreenAnnotationBaseBox(photo);
  if (enabled && usesLaptopBezel(product)) {
    base.left -= photo.width * laptopBezelInset(image) + base.width * 3 / 85.88052;
  }
  return base;
}

/** The guide meets the upper-right bezel on monitors, including resized photos. */
export function monitorAnnotationBaseBox(
  photo: AnnotationBox,
  minimumTop = -Infinity,
  scale = 1,
): AnnotationBox {
  const base = otherScreenAnnotationBaseBox(photo);
  return {
    ...base,
    left: base.left - base.width * 3 / 85.88052,
    top: Math.max(
      photo.top - base.height * horizontalGuideY - base.width * otherAnnotationVerticalGapRatio,
      // The label grows around its horizontal guide, so its upper edge moves with scale.
      minimumTop + base.height * horizontalGuideY * (scale - 1),
    ),
  };
}

// Equivalent to the CSS translate/scale around the upper-right corner. Keeping
// this geometry explicit guards against a shrink moving the sticker right/up.
export function renderedScreenAnnotationBox(
  base: AnnotationBox,
  pageWidth: number,
  type: ScreenAnnotationType,
  saved: ScreenAnnotationPlacement = {},
): AnnotationBox {
  const { x, y, scale } = resolveScreenAnnotationPlacement(type, saved);
  return {
    left: base.left + base.width * (1 - scale) + (x / 100) * pageWidth,
    top: base.top + (y / 100) * pageWidth,
    width: base.width * scale,
    height: base.height * scale,
  };
}
