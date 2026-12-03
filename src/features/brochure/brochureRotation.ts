import { createContext, useContext } from "react";
import type { CSSProperties } from "react";
import type { Campaign } from "../../domain/models";

export const BrochureRotationContext = createContext<{
  pageKey: string;
  rotations?: Campaign["brochureElementRotations"];
  offsets?: Campaign["brochureElementOffsets"];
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
  "data-brochure-moved"?: "true";
};

export type BrochureElementOffset = { x: number; y: number };
export const brochureOffsetTranslation = ({ x, y }: BrochureElementOffset) =>
  `${x}cqw ${y}cqw`;

export function hasManualBrochureOffset(element?: HTMLElement | null) {
  return Boolean(element?.dataset.brochureMoved || element?.dataset.brochureMovePreview);
}

export function remapBrochurePageElements<Value>(
  entries: Record<string, Value>,
  mapPageKey: (key: string) => string | null,
  removeUnscoped = false,
): Record<string, Value> {
  return Object.fromEntries(Object.entries(entries).flatMap(([key, value]) => {
    let parts: unknown;
    try { parts = JSON.parse(key); } catch { return removeUnscoped ? [] : [[key, value]]; }
    if (!Array.isArray(parts) || parts[0] === "product" || parts[0] === "artwork" ||
        typeof parts[1] !== "string")
      return removeUnscoped ? [] : [[key, value]];
    const next = mapPageKey(parts[1]);
    if (next === null) return [];
    parts[1] = next;
    return [[JSON.stringify(parts), value]];
  }));
}

function rotatedStyle(style: CSSProperties | undefined, angle: number) {
  if (!angle) return style;
  const transform = style?.transform;
  return {
    ...style,
    ...(transform && transform !== "none"
      ? { transform: `${transform} rotate(${angle}deg)`, rotate: "" }
      : { rotate: `${angle}deg` }),
  };
}

export function updateRotatedElementStyle(element: HTMLElement, style?: CSSProperties) {
  Object.assign(element.style, rotatedStyle(style, Number(element.dataset.rotationAngle) || 0));
}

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
    const offset = context.offsets?.[key];
    return {
      ...target(key, label, angle),
      "data-brochure-moved": offset ? "true" : undefined,
      style: rotatedStyle(offset ? { ...style, translate: brochureOffsetTranslation(offset) } : style, angle),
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
