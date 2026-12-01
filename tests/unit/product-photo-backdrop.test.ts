import { expect, it } from "vitest";
import { clearPlainProductBackdrop } from "../../src/features/brochure/productPhotoBackdrop";

it.each([255, 222])(
  "removes an opaque neutral backdrop of %s and keeps a white detail in the product",
  (grey) => {
    const width = 40;
    const height = 40;
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const subject = x >= 9 && x < 31 && y >= 10 && y < 30;
        pixels.set(
          x === 20 && y === 20
            ? [grey, grey, grey, 255]
            : subject
              ? [40, 50, 70, 255]
              : [grey, grey, grey, 255],
          (y * width + x) * 4,
        );
      }
    }
    expect(clearPlainProductBackdrop(pixels, width, height)).toBe(true);
    expect(pixels[3]).toBe(0);
    expect(pixels[(20 * width + 20) * 4 + 3]).toBe(255);
    expect(pixels[(24 * width + 24) * 4 + 3]).toBe(255);
  },
);

it("retains opaque white and already transparent product photos", () => {
  const opaque = new Uint8ClampedArray(30 * 30 * 4).fill(255);
  expect(clearPlainProductBackdrop(opaque, 30, 30)).toBe(false);
  const transparent = new Uint8ClampedArray(30 * 30 * 4);
  expect(clearPlainProductBackdrop(transparent, 30, 30)).toBe(false);
});

it("clears a lightly shaded studio background behind a narrow product", () => {
  const width = 100;
  const height = 60;
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const tone = Math.round(252 - y * .66 - x * .13);
      const foreground = y >= 27 && y <= 30 && x >= 6 && x <= 94;
      pixels.set(foreground ? [225, 45, 120, 255] : [tone, tone, tone, 255], (y * width + x) * 4);
    }
  }
  expect(clearPlainProductBackdrop(pixels, width, height)).toBe(true);
  expect(pixels[(55 * width + 95) * 4 + 3]).toBe(0);
  expect(pixels[(28 * width + 50) * 4 + 3]).toBe(255);
});
