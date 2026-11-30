import { createContext, useContext } from "react";
import type { CSSProperties } from "react";
import type { Campaign } from "../../domain/models";

export const BrochureRotationContext = createContext<{
  pageKey: string;
  rotations?: Campaign["brochureElementRotations"];
} | null>(null);

export const ROTATION_TARGET = "[data-brochure-rotation]";
const artworkUpdates = new WeakMap<HTMLElement, (angle: number) => void>();

export function normalizeRotation(degrees: number) {
  if (!Number.isFinite(degrees)) return 0;
  const tenths = Math.round((degrees % 360) * 10);
  if (tenths >= -1800 && tenths <= 1800) return tenths / 10 || 0;
  return (((((tenths + 1800) % 3600) + 3600) % 3600) - 1800) / 10;
}

function target(key: string, label: string, angle: number) {
  return {
    "data-brochure-rotation": key,
    "data-rotation-label": label,
    "data-rotation-angle": angle,
  };
}

type RotationBinding = Partial<ReturnType<typeof target>> & {
  style?: CSSProperties;
};

export function useBrochureRotation(group: string, subject?: string) {
  const context = useContext(BrochureRotationContext);
  return (
    part: string,
    label: string,
    style?: CSSProperties,
  ): RotationBinding => {
    if (!context) return { style };
    const key = JSON.stringify([
      group,
      group === "product" ? subject : context.pageKey,
      ...(group !== "product" && subject ? [subject] : []),
      part,
    ]);
    const angle = context.rotations?.[key] || 0;
    const transform = style?.transform;
    return {
      ...target(key, label, angle),
      style: angle
        ? {
            ...style,
            ...(transform && transform !== "none"
              ? { transform: `${transform} rotate(${angle}deg)` }
              : { rotate: `${angle}deg` }),
          }
        : style,
    };
  };
}

export function artworkRotationTarget(
  id: string,
  label: string,
  angle: number,
  update: (angle: number) => void,
) {
  return {
    ...target(JSON.stringify(["artwork", id]), label, angle),
    ref: (node: HTMLDivElement | null) => {
      if (node) artworkUpdates.set(node, update);
    },
  };
}

export function commitRotation(
  element: HTMLElement,
  angle: number,
  update: (key: string, angle: number) => void,
) {
  const artworkUpdate = artworkUpdates.get(element);
  if (artworkUpdate) artworkUpdate(angle);
  else if (element.dataset.brochureRotation)
    update(element.dataset.brochureRotation, angle);
}

export function measureWithoutRotation<T>(
  element: HTMLElement | null | undefined,
  measure: () => T,
): T {
  if (!element || !Number(element.dataset.rotationAngle)) return measure();
  const { rotate, transform } = element.style;
  if (rotate) element.style.rotate = "none";
  else
    element.style.transform = transform.replace(/\s*rotate\([^)]*\)\s*$/, "");
  try {
    return measure();
  } finally {
    if (rotate) element.style.rotate = rotate;
    else element.style.transform = transform;
  }
}
