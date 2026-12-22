import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import type { Product } from "../../src/domain/models";
import { ProductCard } from "../../src/features/brochure/Brochure";
import {
  analyzeBrochureRows,
  inferBrochureColumns,
} from "../../src/features/brochure/brochureImport";
import {
  brochureColorVariantProducts,
  worksheetColorGroup,
} from "../../src/features/brochure/campaignColorVariants";
import { setOfferProduct } from "../../src/features/brochure/importRowGroups";

const headers = [
  "Kodi",
  "Pershkrimi",
  "Brochure Position",
  "Brands",
  "Cmim i rregullt",
  "Cmimi  happy",
];
const columns = {
  ...inferBrochureColumns(headers),
  codeCol: 0,
  priceCol: 5,
  preserveWorksheet: true,
};
const band = "SMARTWATCH XIAOMI BAND 11";
const phone = "IPHONE 18 PRO MAX 256GB";

function member(name: string, index: number): Product {
  const code = String(index + 1);
  const apple = name.startsWith(phone);
  const brand = apple ? "Apple" : "Xiaomi";
  const regular = apple ? 1899 : 89;
  const row = [
    code,
    name,
    apple ? "5.4" : "6.6",
    brand,
    String(regular),
    apple ? "1749" : "59",
  ];
  const cells = Object.fromEntries(headers.map((h, i) => [h, row[i]!]));
  return {
    code,
    name,
    regular,
    brand,
    excelSource: {
      row: index + 2,
      cells,
      preserveWorksheet: true,
      separateAnnotations: true,
      namedFinishes: true,
    },
  };
}

function saved(members: Product[]): Product {
  const apple = members[0]!.brand === "Apple";
  return {
    ...setOfferProduct(
      members,
      2,
      members.map((m) => m.excelSource!.row),
    ),
    excelSource: members[0]!.excelSource,
    brochurePage: apple ? 5 : 6,
    brochureOrder: apple ? 4 : 6,
    brochureSharedBundleDetails: true,
    sale: String((apple ? 1749 : 59) * members.length),
    brochureContentPlacement: { saving: { x: -7, y: 1 } },
  };
}

const watch = saved(
  ["MIDNIGHT BLACK", "GLACIER SILVER", "MYSTIC ROSE"].map((finish, i) =>
    member(band + " " + finish, i),
  ),
);
const iphone = saved([
  {
    ...member(phone, 0),
    brochureVariants: ["black", "silver", "burgundy"].map((name, i) => ({
      code: String(i + 1),
      name: phone + " " + name,
      color: { name, hex: ["#25292e", "#c9ced1", "#743047"][i]! },
    })),
  },
  member(phone + " GLACIER", 3),
]);

it.each([
  {
    offer: watch,
    caption: band,
    colors: ["midnight black", "glacier silver", "mystic rose"],
  },
  {
    offer: iphone,
    caption: phone,
    colors: ["black", "silver", "burgundy", "glacier"],
  },
])(
  "prints one caption and only circles for saved $caption and new imports",
  ({ offer, caption, colors }) => {
    const before = structuredClone(offer);
    const products = brochureColorVariantProducts([offer]);
    expect(products).toEqual([before]);
    const rows = colors.map((finish, i) => {
      const { cells } = member(
        caption + " " + finish.toUpperCase(),
        i,
      ).excelSource!;
      return headers.map((h) => cells[h]!);
    });
    const imported = analyzeBrochureRows(rows, columns, []);
    expect(imported.finishReviews).toEqual([]);
    expect(imported.products).toHaveLength(1);
    expect(imported.products[0]).toMatchObject({
      name: caption,
      regular: Number(rows[0]![4]),
      sale: rows[0]![5],
    });
    for (const product of [...products, ...imported.products]) {
      const root = document.createElement("div");
      root.innerHTML = renderToStaticMarkup(
        <ProductCard
          product={product}
          campaign={{ id: "c", name: "Test", products: [product] }}
          priceLogo="/price"
          installments={12}
          interior
        />,
      );
      expect(root.querySelector("[data-product-name]")?.textContent).toBe(
        caption,
      );
      expect(root.querySelector(".bundle-variant-color-name")).toBeNull();
      expect(root.querySelectorAll(".brochure-colors")).toHaveLength(1);
      const dots = [
        ...root.querySelectorAll<HTMLElement>(".brochure-color-dot"),
      ];
      expect(dots.map((dot) => dot.title)).toEqual(colors);
      expect(dots.map((dot) => dot.dataset.variantCode)).toEqual(
        rows.map((row) => row[0]),
      );
      expect(new Set(dots.map((dot) => dot.style.backgroundColor)).size).toBe(
        colors.length,
      );
    }
    expect(offer).toEqual(before);
  },
);

it("respects manual copy and color edits and leaves different models separate", () => {
  const edited = structuredClone(watch);
  edited.name = "Custom title";
  edited.bundleProducts![0]!.hideColors = true;
  edited.bundleProducts![1]!.brochureColorSwatches = [
    { name: "Custom", hex: "#aaaabb" },
  ];
  expect(worksheetColorGroup(edited)).toMatchObject({
    caption: "Custom title",
    colors: [{ name: "Custom", hex: "#aaaabb" }, { name: "mystic rose" }],
  });
  edited.bundleProducts![1]!.name =
    "SMARTWATCH XIAOMI BAND 11 PRO GLACIER SILVER";
  expect(worksheetColorGroup(edited)).toBeNull();
});
