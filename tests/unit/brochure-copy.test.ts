import { expect, it } from "vitest";
import { albanianBrochureText, brochureProductName } from "../../src/features/brochure/brochureCopy";

it("strips device specifications even when the brochure has no visible detail tiles", () => {
  expect(brochureProductName({
    code: "1",
    brand: "Apple",
    name: 'MACBOOK PRO 14" M5 PRO PROLED XDR 15C-CPU/16C-GPU/24GB/1TB SSD',
    brochureDetails: [],
  })).toBe("MACBOOK PRO");
  expect(brochureProductName({
    code: "2",
    brand: "Samsung",
    name: "SAMSUNG GALAXY S26 5G 12/512",
  })).toBe("GALAXY S26 5G");
  expect(brochureProductName({
    code: "3",
    brand: "LG",
    name: "TV QNED LG 55QNED70B3C 120Hz",
  })).toBe("TV QNED 55QNED70B3C");
  expect(brochureProductName({
    code: "4",
    name: "FURRE AB-32GB-X 72 L",
  })).toBe("FURRË AB-32GB-X");
});

it("restores Albanian spelling and keeps case and product identifiers", () => {
  expect(albanianBrochureText("Enelarese, FURRE dhe rrobatharese. FURRE120"))
    .toBe("Enëlarëse, FURRË dhe rrobatharëse. FURRE120");
  expect(albanianBrochureText("Permasat, niveli i zhurmes"))
    .toBe("Përmasat, niveli i zhurmës");
});
