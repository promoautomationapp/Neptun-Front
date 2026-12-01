import { expect, it } from "vitest";
import {
  angledApplianceScore,
  hasCatalogDefaultPhoto,
  prefersAngledCatalogPhoto,
} from "../../src/features/brochure/applianceCatalogPhotos";

const size = 120;

function appliancePixels(view: "front" | "angle" | "open" | "detail") {
  const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
  const width = view === "detail" ? 94 : 74;
  for (let x = 20; x < 20 + width; x++) {
    const bottom = view === "front" ? 111 : Math.round(112 - (x - 20) * 0.12);
    const top = view === "detail" ? 65 : 18;
    for (let y = top; y <= bottom; y++) {
      if (view === "open" && x < 44 && (y < 64 || y > 82)) continue;
      pixels.fill(140, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  return pixels;
}

it("prefers the full angled cabinet over straight-on shots, details and open-door silhouettes", () => {
  expect(
    angledApplianceScore(appliancePixels("angle"), size, size),
  ).toBeGreaterThan(0);
  for (const view of ["front", "open", "detail"] as const)
    expect(angledApplianceScore(appliancePixels(view), size, size)).toBe(0);
});

it("uses the preference for freestanding appliances including the dishwashers in the reference", () => {
  for (const name of [
    "Rrobalarëse",
    "Rrobatharëse",
    "Shporet",
    "Enëlarëse",
    "Tumble dryer",
  ])
    expect(prefersAngledCatalogPhoto({ code: "1", name })).toBe(true);
  for (const name of [
    "Furrë montuese",
    "Enëlarëse montuese",
    "Built-in washer",
    "Mini shporet",
    "Pllakë gatimi",
    "TV",
  ])
    expect(prefersAngledCatalogPhoto({ code: "1", name })).toBe(false);
  expect(
    prefersAngledCatalogPhoto({
      code: "1",
      name: "Enëlarëse Bosch",
      categoryPath: "Pajisje shtëpiake > Enëlarëse montuese",
    }),
  ).toBe(false);
});

it("only considers the automatic catalog image", () => {
  const product = {
    code: "1",
    name: "Rrobalarëse",
    image: "/api/assets/washer",
  };
  expect(hasCatalogDefaultPhoto(product)).toBe(true);
  expect(hasCatalogDefaultPhoto({ ...product, skipAiCutout: true })).toBe(
    false,
  );
  expect(
    hasCatalogDefaultPhoto({ ...product, aiOriginalImage: product.image }),
  ).toBe(false);
  expect(
    hasCatalogDefaultPhoto({
      ...product,
      aiReviewedImageSource: product.image,
    }),
  ).toBe(false);
});
