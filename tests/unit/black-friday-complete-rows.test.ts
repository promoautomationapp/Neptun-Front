import { expect, it } from "vitest";
import {
  blackFridayFrames,
  blackFridayReference,
} from "../../src/features/brochure/blackFridayDesign";
import { productImageFit } from "../../src/features/brochure/productImageFit";
import { cardSize, fittingProductCount } from "../../src/features/brochure/brochureLayout";

it.each([
  ["grid7", [2, 2, 3]],
  ["tv7", [2, 3, 2]],
] as const)("lays out seven offers in %s and keeps the same side margins per row", (layout, pattern) => {
  const products = Array.from({ length: 8 }, (_, index) => ({ code: String(index), name: `Offer ${index}` }));
  expect(fittingProductCount(products, layout)).toBe(7);
  const frames = blackFridayFrames(2, products.slice(0, 7), {}, layout);
  let start = 0;
  for (const count of pattern) {
    const row = frames.slice(start, start + count);
    expect(row.every((frame) => frame.y === row[0]!.y)).toBe(true);
    expect(row[0]!.x).toBeCloseTo(2.25);
    const last = row.at(-1)!;
    expect(last.x + last.width).toBeCloseTo(97.75);
    expect(cardSize({}, layout, start).width).toBe(6 / count);
    start += count;
  }
});

it("expands the original eleven-offer page's last two products across the row", () => {
  const native = blackFridayReference.pages.find((page) => page.number === 11)!;
  const before = structuredClone(native);
  const products = native.frames.map((frame) => ({
    code: frame.code || frame.model,
    name: frame.model,
  }));
  const frames = blackFridayFrames(11, products, {
    brochureReferenceDesign: "black-friday",
  });
  expect(frames).toHaveLength(11);
  const last = frames.slice(-2);
  const left = Math.min(...frames.map((frame) => frame.x));
  const right = Math.max(...frames.map((frame) => frame.x + frame.width));
  expect(last[0]!.x).toBeCloseTo(left);
  expect(last[1]!.x + last[1]!.width).toBeCloseTo(right);
  expect(last[0]!.width).toBeGreaterThan(frames[0]!.width);
  expect(native).toEqual(before);
});

it("keeps automatic photos fitted but allows a manually enlarged photo beyond its slot", () => {
  const geometry = {
    naturalWidth: 800,
    naturalHeight: 600,
    imageBoxWidth: 400,
    imageBoxHeight: 300,
    wrapWidth: 400,
    wrapHeight: 300,
  };
  const requested = { x: -40, y: 150, scale: 8 };
  expect(
    productImageFit({ ...geometry, base: requested }).scale,
  ).toBeLessThanOrEqual(1);
  expect(
    productImageFit({ ...geometry, base: requested, allowOverflow: true }),
  ).toEqual(requested);
});
