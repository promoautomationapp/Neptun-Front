import type { CSSProperties } from "react";
import type { Placement } from "../../domain/models";

export interface ProductCardPlacement {
  x: number;
  y: number;
  scale: number;
}

export function productCardPlacement(saved?: Placement): ProductCardPlacement {
  return {
    x: Number.isFinite(saved?.x) ? saved!.x! : 0,
    y: Number.isFinite(saved?.y) ? saved!.y! : 0,
    scale:
      saved?.scale && Number.isFinite(saved.scale) && saved.scale > 0
        ? saved.scale
        : 1,
  };
}

export function productCardLayoutStyle(
  saved?: Placement,
): CSSProperties | undefined {
  if (!saved) return undefined;
  const { x, y, scale } = productCardPlacement(saved);
  return { translate: `${x}cqw ${y}cqw`, scale, transformOrigin: "top left" };
}

export function selectionBounds(boxes: readonly DOMRect[]) {
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
  };
}

export function nearestProductSlot<T extends { box: DOMRect }>(
  cards: readonly T[], x: number, y: number,
) {
  let closest: T | undefined;
  let distance = Infinity;
  for (const card of cards) {
    const { left, right, top, bottom, width, height } = card.box;
    if (y < top + height * 0.08 || y > bottom - height * 0.08) continue;
    const gap = Math.max(left - x, x - right, 0);
    if (gap <= Math.min(32, width * 0.14) && gap < distance) {
      closest = card;
      distance = gap;
    }
  }
  return closest && {
    card: closest,
    after: x >= closest.box.left + closest.box.width / 2,
  };
}

export function adjustProductGroup(
  items: readonly { box: DOMRect; placement: ProductCardPlacement }[],
  page: DOMRect,
  offset: { x: number; y: number },
  factor: number,
) {
  const group = selectionBounds(items.map(({ box }) => box));
  const left = group.left + (group.width * (1 - factor)) / 2;
  const top = group.top + (group.height * (1 - factor)) / 2;
  // Keep movement on the page, retaining the exact requested scale even when
  // the resized group is intentionally larger than the available space.
  const x = Math.max(
    Math.min(page.left, group.left, left),
    Math.min(
      Math.max(page.right, group.right, left + group.width * factor) -
        group.width * factor,
      left + offset.x,
    ),
  );
  const y = Math.max(
    Math.min(page.top, group.top, top),
    Math.min(
      Math.max(page.bottom, group.bottom, top + group.height * factor) -
        group.height * factor,
      top + offset.y,
    ),
  );
  return items.map(({ box, placement }) => ({
    x:
      placement.x +
      ((x + (box.left - group.left) * factor - box.left) / page.width) * 100,
    y:
      placement.y +
      ((y + (box.top - group.top) * factor - box.top) / page.width) * 100,
    scale: placement.scale * factor,
  }));
}
